import { expect } from 'chai'
import request from 'supertest'
import mongoose from 'mongoose'
import { startTestDb, stopTestDb, clearTestDb, buildTestApp, seedTenantAndUsers, signToken } from './setup.test-helper.js'
import Sale from '../src/models/sale.js'
import Setting from '../src/models/setting.js'
import Machine from '../src/models/machine.js'
import Invoice from '../src/models/invoice.js'
import InvoiceRequest from '../src/models/invoiceRequest.js'
import { collect, issuePending, runOnce, getConfig, HOLD_MS } from '../src/services/invoicing.js'
import { resetTocTokens } from '../src/services/toconline.js'
import { isValidNif } from '../src/utils/nif.js'

// A MOCK of TOC Online: the real account belongs to a real company and is never called from tests.
function mockToc() {
  const m = { calls: [], docs: [], mode: 'ok' }
  const json = (status, body) => ({ ok: status < 300, status, json: async () => body, headers: { get: () => null } })
  m.fetch = async (url, opts) => {
    m.calls.push({ url, method: opts.method })
    if (url.includes('/auth?')) return { ok: false, status: 302, headers: { get: () => 'https://oauth.pstmn.io/v1/callback?code=abc' } }
    if (url.endsWith('/token')) return json(200, { access_token: 't', expires_in: 14400 })
    if (url.endsWith('/commercial_sales_documents')) {
      if (m.mode === 'refuse') return json(422, { errors: ['x'] })
      if (m.mode === 'lost') throw new Error('socket hang up')
      m.docs.push(JSON.parse(opts.body))
      return json(201, { data: { id: String(m.docs.length), attributes: { document_no: `FR 2026/${m.docs.length}` } } })
    }
    return json(200, { success: true })
  }
  return m
}

describe('Invoicing (TOC Online, mocked)', function () {
  this.timeout(30000)
  let app, tenant, tok, toc, savedSync
  const h = () => ({ Authorization: `Bearer ${tok}` })
  const later = () => new Date(Date.now() + HOLD_MS + 60_000)
  const creds = { clientId: 'id', clientSecret: 'segredo-toc', oauthUrl: 'https://mock.invalid/oauth', apiUrl: 'https://mock.invalid' }
  before(async () => {
    savedSync = process.env.SYNC_SERVER_URL; delete process.env.SYNC_SERVER_URL // invoicing is central-only; other suites leave it set
    await startTestDb(); await clearTestDb(); await Invoice.init(); app = await buildTestApp()
    const s = await seedTenantAndUsers(); tenant = s.tenant; tok = signToken(s.admin)
  })
  after(async () => { if (savedSync !== undefined) process.env.SYNC_SERVER_URL = savedSync; await stopTestDb() })
  beforeEach(async () => {
    await Promise.all([Sale.deleteMany({}), Invoice.deleteMany({}), InvoiceRequest.deleteMany({}), Setting.deleteMany({})])
    resetTocTokens(); toc = mockToc()
  })
  const enable = () => request(app).put('/api/admin/invoicing').set(h()).send({ ...creds, enabled: true })
  const sale = (o) => Sale.create({ tenantId: tenant._id, type: 'payment', method: 'cash', amount: 5, ...o })
  const run = () => runOnce(tenant._id, { fetchImpl: toc.fetch, now: later() })

  it('checks the NIF check digit', () => {
    expect(isValidNif('123456789')).to.equal(true)
    expect(isValidNif('123456780')).to.equal(false)
    expect(isValidNif('12345')).to.equal(false)
  })

  it('is off by default; secrets are encrypted, never returned, never synced', async () => {
    const g = await request(app).get('/api/admin/invoicing').set(h())
    expect(g.body.config.enabled).to.equal(false)
    const r = await enable()
    expect(r.status).to.equal(200)
    expect(JSON.stringify(r.body)).to.not.include('segredo-toc')
    expect(JSON.stringify((await Setting.findOne({ key: 'invoicing.config' }).lean()).value)).to.not.include('segredo-toc')
    expect((await getConfig(tenant._id)).clientSecret).to.equal('segredo-toc')
    expect((await request(app).get('/api/admin/settings/invoicing.config').set(h())).body.value).to.equal(null)
    const pull = await request(app).get('/api/sync/pull/settings').set('Authorization', 'ApiKey test-kiosk-api-key')
    expect(pull.body.map((s) => s.key)).to.include('invoicing.public').and.not.include('invoicing.config')
  })

  // The central data of 2026-11-28, anonymised: same counts and sums.
  it('reference day: 54 documents, 235.00 EUR; card spend excluded', async () => {
    await enable()
    const split = (total, n) => { const each = Math.floor((total * 100) / n); return Array.from({ length: n }, (_, i) => (i ? each : total * 100 - each * (n - 1)) / 100) }
    const add = async (list, o, tag) => { for (const [i, amount] of list.entries()) await sale({ ...o, amount, batchId: `${tag}-${i}` }) }
    await add(split(121, 38), {}, 'cash')
    await add(split(29.5, 6), { method: 'mbway' }, 'mb')
    await add(split(74.5, 9), { type: 'recharge' }, 'rc')
    await add([10], { type: 'card_purchase' }, 'cp')
    await add(split(73.5, 20), { method: 'card' }, 'card')
    await sale({ type: 'admin_start', amount: 0, method: 'admin' })
    await sale({ type: 'gift_card', amount: 10, method: 'gift' })
    await sale({ type: 'recharge', method: 'card', metadata: { voided: true } })
    await run(); await run(); await run()
    expect(toc.docs).to.have.length(54)
    expect(Math.round(toc.docs.reduce((t, d) => t + d.lines[0].unit_price, 0) * 100)).to.equal(23500)
    expect(toc.docs.every((d) => d.document_type === 'FR' && d.vat_included_prices && d.lines[0].tax_percentage === 23)).to.equal(true)
    // flat body; cash = MO, MB WAY = TR
    expect(toc.docs.some((d) => 'data' in d)).to.equal(false)
    expect(toc.docs.filter((d) => d.payment_mechanism === 'TR')).to.have.length(6)
    expect(toc.docs.filter((d) => d.payment_mechanism === 'MO')).to.have.length(48)
  })

  it('one line per machine/service with the linked TOC item; unlinked ones use the general article code', async () => {
    const w20 = await Machine.create({ tenantId: tenant._id, name: 'L20', type: 'wash', weight: 20 })
    const d18 = await Machine.create({ tenantId: tenant._id, name: 'S18', type: 'dry', weight: 18 })
    await request(app).put('/api/admin/invoicing').set(h()).send({ ...creds, enabled: true, itemCode: 'GERAL', itemCodes: { wash20: 'L20KG', dry18: 'S18KG', recharge: 'CARREGAMENTO' }, itemIds: { wash20: '7' }, itemTaxes: { wash20: 'NOR', dry18: 'RED' } })
    await sale({ batchId: 'x', machineId: w20._id, amount: 10.5 }); await sale({ batchId: 'x', machineId: d18._id, amount: 2 })
    await sale({ batchId: 'x', type: 'recharge', amount: 10 }); await sale({ batchId: 'x', type: 'card_purchase', amount: 10 })
    await run()
    expect(toc.docs).to.have.length(1)
    const l = toc.docs[0].lines
    expect(l.map((x) => [x.item_code, x.unit_price, x.description])).to.have.deep.members([
      ['L20KG', 10.5, 'Lavar 20Kg'], ['S18KG', 2, 'Secar 18Kg'], ['CARREGAMENTO', 10, 'Carregamento cartão'], ['GERAL', 10, 'Compra cartão'],
    ])
    expect(l.find((x) => x.item_code === 'L20KG').item_id).to.equal(7)
    expect(l.find((x) => x.item_code === 'S18KG')).to.include({ tax_code: 'RED' }).and.not.have.property('tax_percentage')
    expect(l.find((x) => x.item_code === 'GERAL')).to.include({ tax_percentage: 23 })
    expect(Math.round(l.reduce((t, x) => t + x.unit_price, 0) * 100)).to.equal(3250)
    const cats = (await request(app).get('/api/admin/invoicing').set(h())).body.categories.map((c) => c.key)
    expect(cats).to.deep.equal(['wash20', 'dry18', 'card_purchase', 'recharge'])
  })

  it('lists the TOC services to link', async () => {
    await request(app).put('/api/admin/invoicing').set(h()).send(creds)
    const { listTocItems } = await import('../src/services/invoicing.js')
    const f = async (url, o) => url.includes('/services') ? { ok: true, status: 200, json: async () => ({ data: [{ id: '3', attributes: { item_code: 'L20KG', item_description: 'Lavar 20Kg', sales_price: 10.5 } }] }), headers: { get: () => null } } : toc.fetch(url, o)
    const g = async (url, o) => url.includes('/commercial_document_series') ? { ok: true, status: 200, json: async () => ({ data: [{ attributes: { prefix: 'A' } }, { attributes: { prefix: 'A' } }] }), headers: { get: () => null } } : f(url, o)
    expect(await listTocItems(tenant._id, { fetchImpl: g })).to.deep.equal({ items: [{ id: '3', code: 'L20KG', description: 'Lavar 20Kg', price: 10.5, tax: '', active: true }], series: ['A'] })
  })

  it('never invoices sales from before it was switched on', async () => {
    await sale({ createdAt: new Date(Date.now() - 86400_000) })
    await enable(); await run()
    expect(toc.docs).to.have.length(0)
  })

  it('one document per batch, held until the prompt closes, with NIF and e-mail', async () => {
    await enable()
    await sale({ batchId: 'b1' }); await sale({ batchId: 'b1', amount: 3 })
    await runOnce(tenant._id, { fetchImpl: toc.fetch })
    expect(toc.docs).to.have.length(0)
    const r = await request(app).post('/api/pos/invoice-details').set('Authorization', 'ApiKey test-kiosk-api-key').send({ batchId: 'b1', nif: '123456789', email: 'a@example.com', done: true })
    expect(r.status).to.equal(200)
    await runOnce(tenant._id, { fetchImpl: toc.fetch })
    expect(toc.docs).to.have.length(1)
    expect(toc.docs[0]).to.include({ customer_tax_registration_number: '123456789', external_reference: 'b1' })
    expect(toc.docs[0].lines[0].unit_price).to.equal(8)
    expect(toc.calls.some((c) => c.method === 'PATCH' && c.url.endsWith('/api/email/document'))).to.equal(true)
    expect((await request(app).post('/api/pos/invoice-details').set('Authorization', 'ApiKey test-kiosk-api-key').send({ batchId: 'b2', nif: '111' })).status).to.equal(400)
  })

  it('refund after issuing = credit note; refund before = taken off', async () => {
    await enable()
    const a = await sale({ batchId: 'a' })
    const b = await sale({ batchId: 'b', amount: 6 })
    await sale({ type: 'refund', amount: -2, refundOf: b._id })
    await run()
    expect(toc.docs.map((d) => d.lines[0].unit_price).sort()).to.deep.equal([4, 5])
    const frA = `FR 2026/${toc.docs.findIndex((d) => d.external_reference === 'a') + 1}`
    await sale({ type: 'refund', amount: -5, refundOf: a._id })
    await run(); await run()
    expect(toc.docs).to.have.length(3)
    expect(toc.docs[2]).to.include({ document_type: 'NC', parent_document_reference: frA })
  })

  it('retries a refusal, never repeats by itself when the answer is lost', async () => {
    await enable(); await sale({})
    toc.mode = 'refuse'; await run()
    expect((await Invoice.findOne()).status).to.equal('error')
    toc.mode = 'lost'
    await issuePending(tenant._id, await getConfig(tenant._id), { fetchImpl: toc.fetch, now: new Date(Date.now() + 86400_000) })
    expect((await Invoice.findOne()).status).to.equal('review')
    toc.mode = 'ok'; await run()
    expect(toc.docs).to.have.length(0)
    await request(app).post(`/api/admin/invoicing/retry/${(await Invoice.findOne())._id}`).set(h())
    await run()
    expect(toc.docs).to.have.length(1)
  })

  it('kept cash is only invoiced when the admin presses Faturar', async () => {
    await enable()
    const k = await sale({ type: 'other', amount: 1.5, items: [{ type: 'cash_kept', amount: 1.5 }] })
    await run()
    expect(toc.docs).to.have.length(0)
    const list = await request(app).get('/api/admin/invoicing').set(h())
    expect(list.body.toSettle.map((x) => x.id)).to.deep.equal([String(k._id)])
    const r = await request(app).post(`/api/admin/invoicing/settle/${k._id}`).set(h()).send({})
    expect(r.body.toSettle).to.have.length(0)
    await run()
    expect(toc.docs).to.have.length(1)
  })

  it('the receipt prompt asks for the NIF only for money that is invoiced', async () => {
    await enable()
    await sale({ batchId: 'cash-1' }); await sale({ batchId: 'card-1', method: 'card' })
    const hint = async (id) => (await request(app).get(`/api/pos/receipt-hint/${id}`).set('Authorization', 'ApiKey test-kiosk-api-key')).body.invoicing
    expect(await hint('cash-1')).to.equal(true)
    expect(await hint('card-1')).to.equal(false)
  })

  it('does nothing while switched off', async () => {
    await sale({})
    await collect(tenant._id, await getConfig(tenant._id), later())
    expect(await Invoice.countDocuments()).to.equal(0)
  })
})
