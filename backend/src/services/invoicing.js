/**
 * Invoicing, on the CENTRAL server only. Formula: a document is issued for money that came IN (a machine payment in cash or MB WAY, a
 * card top-up in cash or MB WAY, the purchase of a card), one per payment batch, VAT included. Excluded: payments with a loyalty card,
 * staff starts, gift cards, voided top-ups, sales from before invoicing was switched on. Money kept in the machine ('cash_kept') is
 * only invoiced when an admin presses Faturar. A refund of an invoiced sale is a credit note; refunded before issuing = taken off.
 */
import Setting from '../models/setting.js'
import Sale from '../models/sale.js'
import Invoice from '../models/invoice.js'
import Machine from '../models/machine.js'
import InvoiceRequest from '../models/invoiceRequest.js'
import { encrypt, decrypt } from './platformSettings.js'
import { createDocument, emailDocument, communicateToAt, listItems, listSeries } from './toconline.js'
import { isValidNif } from '../utils/nif.js'
import { roundMoney } from '../utils/money.js'

export const CONFIG_KEY = 'invoicing.config'
export const PUBLIC_KEY = 'invoicing.public' // { enabled }: syncs to the shop PC so the kiosk asks for the NIF
export const HOLD_MS = 5 * 60_000 // documents cannot be changed: wait for the customer's NIF (the kiosk prompt lasts 3 min at most)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const SECRETS = ['clientSecret', 'atPassword']
const TEXTS = ['clientId', 'oauthUrl', 'apiUrl', 'redirectUri', 'series', 'itemCode', 'atUsername']
const bad = (msg) => Object.assign(new Error(msg), { status: 400 })

export const isCentral = () => !process.env.SYNC_SERVER_URL

async function rawConfig(tenantId) {
  return (await Setting.findOne({ tenantId, key: CONFIG_KEY }).lean())?.value || {}
}
export async function getConfig(tenantId) {
  const c = await rawConfig(tenantId)
  return { vatRate: 23, ...c, clientSecret: c.clientSecret ? decrypt(c.clientSecret) : '', atPassword: c.atPassword ? decrypt(c.atPassword) : '' }
}
export async function getPublicConfig(tenantId) {
  const c = await rawConfig(tenantId)
  const out = { itemCodes: c.itemCodes || {}, itemIds: c.itemIds || {}, itemTaxes: c.itemTaxes || {}, enabled: !!c.enabled, enabledAt: c.enabledAt || null, provider: 'toconline', vatRate: c.vatRate || 23, atCommunicate: !!c.atCommunicate }
  for (const k of TEXTS) out[k] = c[k] || ''
  for (const k of SECRETS) out[`${k}Set`] = !!c[k]
  return out
}

export async function saveConfig(tenantId, body = {}) {
  const cur = await rawConfig(tenantId)
  const next = { ...cur }
  for (const k of TEXTS) if (body[k] !== undefined) next[k] = String(body[k]).trim()
  for (const k of ['oauthUrl', 'apiUrl']) if (next[k] && !/^https:\/\/[^\s]+$/.test(next[k])) throw bad('Os endereços têm de começar por https://')
  for (const k of SECRETS) if (body[k]) next[k] = encrypt(String(body[k]).trim())
  if (body.vatRate !== undefined) {
    const n = Number(body.vatRate)
    if (!Number.isFinite(n) || n <= 0 || n > 40) throw bad('Taxa de IVA inválida')
    next.vatRate = n
  }
  for (const k of ['itemCodes', 'itemIds', 'itemTaxes']) {
    if (body[k] === undefined) continue
    const o = {}
    for (const [cat, v] of Object.entries(body[k] || {})) {
      if (!/^[a-z_]+\d*(\.\d+)?$/.test(cat) || typeof v !== 'string' && typeof v !== 'number') continue
      if (String(v).trim()) o[cat] = String(v).trim().slice(0, 60)
    }
    next[k] = o
  }
  if (body.atCommunicate !== undefined) next.atCommunicate = !!body.atCommunicate
  if (body.enabled !== undefined) {
    next.enabled = !!body.enabled
    if (next.enabled && !(next.clientId && next.clientSecret && next.oauthUrl && next.apiUrl)) throw bad('Preencha Client ID, secret e os dois endereços antes de ligar')
    if (next.enabled && !cur.enabled) next.enabledAt = new Date().toISOString() // never retroactive
  }
  await Setting.updateOne({ tenantId, key: CONFIG_KEY }, { $set: { value: next } }, { upsert: true })
  await Setting.updateOne({ tenantId, key: PUBLIC_KEY }, { $set: { value: { enabled: !!next.enabled } } }, { upsert: true })
}

export async function saveRequest(tenantId, { batchId, nif, email, done }) {
  const id = String(batchId || '').trim().slice(0, 100)
  if (!id) throw bad('batchId is required')
  const set = {}
  if (nif) { if (!isValidNif(nif)) throw bad('NIF inválido'); set.nif = String(nif).trim() }
  if (email) { if (!EMAIL_RE.test(email)) throw bad('Email inválido'); set.email = String(email).trim() }
  if (done) set.done = true
  await InvoiceRequest.updateOne({ tenantId, batchId: id }, { $set: set }, { upsert: true })
  return { batchId: id, ...set }
}

const isKeptCash = (s) => s.type === 'other' && (Array.isArray(s.items) ? s.items : [s.items]).some((i) => i?.type === 'cash_kept')

export function isInvoiceable(s) {
  if (s.metadata?.voided || !(s.amount > 0)) return false
  if (s.type === 'card_purchase') return s.method !== 'card' && s.method !== 'gift'
  return (s.type === 'payment' || s.type === 'recharge') && (s.method === 'cash' || s.method === 'mbway')
}

function describe(sales) {
  const names = { payment: 'Serviços de lavandaria', recharge: 'Carregamento de cartão', card_purchase: 'Cartão de cliente', other: 'Serviços de lavandaria' }
  return [...new Set(sales.map((s) => names[s.type]))].join(' + ')
}

const kgLabel = (w) => `${String(w).replace('.', ',')}Kg`
/** What a sale is, for the TOC item: card_purchase, recharge, wash<kg>, dry<kg>, or 'default' when the machine is unknown. */
export function categoryOf(sale, machines) {
  if (sale.type === 'card_purchase' || sale.type === 'recharge') return sale.type
  const m = machines.get(String(sale.machineId))
  return m && m.weight > 0 ? `${m.type === 'dry' ? 'dry' : 'wash'}${m.weight}` : 'default'
}
export function categoryLabel(cat) {
  if (cat === 'card_purchase') return 'Compra cartão'
  if (cat === 'recharge') return 'Carregamento cartão'
  const m = /^(wash|dry)(.+)$/.exec(cat)
  return m ? `${m[1] === 'dry' ? 'Secar' : 'Lavar'} ${kgLabel(m[2])}` : 'Serviços de lavandaria'
}
async function machineMap(tenantId) {
  return new Map((await Machine.find({ tenantId }).select('type weight').lean()).map((m) => [String(m._id), m]))
}
/** One line per category; amounts are what came in minus refunds already taken off (they add up to the document). */
export function buildLines(sales, refunds, machines) {
  const byId = new Map(sales.map((s) => [String(s._id), s]))
  const sums = new Map()
  const add = (cat, v) => sums.set(cat, roundMoney((sums.get(cat) || 0) + v))
  for (const s of sales) add(categoryOf(s, machines), s.amount)
  for (const r of refunds) { const o = byId.get(String(r.refundOf)); if (o) add(categoryOf(o, machines), r.amount) }
  return [...sums].filter(([, a]) => a > 0).map(([category, amount]) => ({ category, description: categoryLabel(category), amount }))
}

/** Categories that can be linked to a TOC item: the machines of the shop plus the two card ones. */
export async function listCategories(tenantId) {
  const cats = new Set(['card_purchase', 'recharge'])
  for (const m of (await machineMap(tenantId)).values()) if (m.weight > 0) cats.add(`${m.type === 'dry' ? 'dry' : 'wash'}${m.weight}`)
  return [...cats].sort((a, b) => (a.startsWith('wash') ? 0 : a.startsWith('dry') ? 1 : 2) - (b.startsWith('wash') ? 0 : b.startsWith('dry') ? 1 : 2) || a.localeCompare(b, 'en', { numeric: true })).map((key) => ({ key, label: categoryLabel(key) }))
}

/** Services and receipt series of the TOC Online company, to pick from instead of typing. */
export async function listTocItems(tenantId, opts = {}) {
  const cfg = await getConfig(tenantId)
  if (!(cfg.clientId && cfg.clientSecret && cfg.oauthUrl && cfg.apiUrl)) throw bad('Preencha e guarde Client ID, secret e os endereços primeiro')
  try {
    return { items: await listItems(cfg, opts.fetchImpl), series: await listSeries(cfg, opts.fetchImpl).catch(() => []) }
  } catch (e) { throw bad(e.message) }
}

async function insert(doc) {
  try { return await Invoice.create(doc) } catch (e) { if (e?.code !== 11000) throw e; return null }
}

/** Turn new sales and refunds into queued documents. */
export async function collect(tenantId, cfg, now = new Date()) {
  if (!cfg.enabled || !cfg.enabledAt) return
  const since = new Date(cfg.enabledAt)
  const done = new Set((await Invoice.find({ tenantId, kind: 'FR' }).select('saleIds').lean()).flatMap((i) => i.saleIds.map(String)))
  const sales = (await Sale.find({ tenantId, createdAt: { $gte: since }, type: { $in: ['payment', 'recharge', 'card_purchase'] } }).sort({ createdAt: 1 }).lean())
    .filter((s) => isInvoiceable(s) && !done.has(String(s._id)))
  const groups = new Map()
  for (const s of sales) {
    const k = s.batchId || String(s._id)
    groups.set(k, [...(groups.get(k) || []), s])
  }
  const machines = await machineMap(tenantId)
  for (const [k, group] of groups) {
    const req = await InvoiceRequest.findOne({ tenantId, batchId: k }).lean()
    // _id time = when the sale reached this server (an offline shop sends old sales; the NIF follows right behind them)
    if (!req?.done && group.some((s) => now - s._id.getTimestamp() < HOLD_MS)) continue
    const refunds = await Sale.find({ tenantId, type: 'refund', refundOf: { $in: group.map((s) => s._id) } }).lean()
    // marked refunded but the refund row has not arrived yet: wait for it
    if (group.some((s) => s.status === 'refunded' && !refunds.some((r) => String(r.refundOf) === String(s._id)))) continue
    const amount = roundMoney(group.reduce((t, s) => t + s.amount, 0) + refunds.reduce((t, r) => t + r.amount, 0))
    if (!(amount > 0)) continue
    await insert({
      tenantId, key: `FR:${group[0]._id}`, kind: 'FR', batchId: k, saleIds: group.map((s) => s._id), nettedRefundIds: refunds.map((r) => r._id),
      amount, method: group[0].method, description: describe(group), lines: buildLines(group, refunds, machines), saleDate: group[0].createdAt, nif: req?.nif || '', email: req?.email || '',
    })
  }
  const frs = await Invoice.find({ tenantId, kind: 'FR', status: 'issued' }).lean()
  const bySale = new Map(frs.flatMap((f) => f.saleIds.map((id) => [String(id), f])))
  const refunds = await Sale.find({ tenantId, type: 'refund', createdAt: { $gte: since }, refundOf: { $in: frs.flatMap((f) => f.saleIds) } }).lean()
  const orig = new Map((await Sale.find({ tenantId, _id: { $in: refunds.map((r) => r.refundOf) } }).lean()).map((o) => [String(o._id), o]))
  for (const r of refunds) {
    const fr = bySale.get(String(r.refundOf))
    const amount = roundMoney(Math.abs(r.amount))
    if (!fr || !(amount > 0) || fr.nettedRefundIds.map(String).includes(String(r._id))) continue
    await insert({ tenantId, key: `NC:${r._id}`, kind: 'NC', batchId: `NC-${r._id}`, saleIds: [r._id], parentId: fr._id, amount, method: fr.method, description: `Anulação: ${fr.description}`, lines: orig.get(String(r.refundOf)) ? buildLines([orig.get(String(r.refundOf))], [], machines).map((l) => ({ ...l, amount })) : [], saleDate: r.createdAt, nif: fr.nif, email: fr.email })
  }
}

/** Ask the provider for the queued documents. */
export async function issuePending(tenantId, cfg, { fetchImpl, now = new Date() } = {}) {
  if (!cfg.enabled) return
  // left in 'issuing' by a restart: nobody knows if the document exists
  await Invoice.updateMany({ tenantId, status: 'issuing', updatedAt: { $lt: new Date(now - 10 * 60_000) } }, { $set: { status: 'review', error: 'Interrompido durante a emissão: confirme na TOC Online' } })
  const due = await Invoice.find({ tenantId, status: { $in: ['pending', 'error'] }, nextTryAt: { $lte: now } }).sort({ saleDate: 1 }).limit(20).select('_id').lean()
  for (const { _id } of due) {
    const inv = await Invoice.findOneAndUpdate({ _id, status: { $in: ['pending', 'error'] } }, { $set: { status: 'issuing' }, $inc: { attempts: 1 } }, { new: true })
    if (!inv) continue
    try {
      const parent = inv.parentId ? await Invoice.findById(inv.parentId).lean() : null
      const doc = await createDocument(cfg, inv, parent, fetchImpl)
      inv.set({ ...doc, status: 'issued', issuedAt: now, error: '' })
    } catch (e) {
      inv.set(e.definite
        ? { status: 'error', error: e.message, nextTryAt: new Date(+now + Math.min(6 * 3600_000, 60_000 * 2 ** inv.attempts)) }
        : { status: 'review', error: `${e.message} (sem confirmação: confirme na TOC Online antes de repetir)` })
    }
    await inv.save()
    if (inv.status === 'issued') await afterIssue(inv, cfg, { fetchImpl, now })
  }
}

// E-mail and AT communication: the document already exists, a failure here is only noted.
async function afterIssue(inv, cfg, { fetchImpl, now }) {
  const errors = []
  if (inv.email) await emailDocument(cfg, inv.docId, inv.email, fetchImpl).then(() => { inv.emailedAt = now }).catch((e) => errors.push(`email: ${e.message}`))
  if (cfg.atCommunicate && cfg.atUsername && cfg.atPassword) await communicateToAt(cfg, inv.docId, fetchImpl).then(() => { inv.atSentAt = now }).catch((e) => errors.push(`AT: ${e.message}`))
  inv.error = errors.join('; ')
  await inv.save()
}

export async function runOnce(tenantId, opts = {}) {
  const cfg = await getConfig(tenantId)
  await collect(tenantId, cfg, opts.now)
  await issuePending(tenantId, cfg, opts)
}

/** Money kept in the machine that has no document yet: "por acertar". */
export async function listToSettle(tenantId) {
  const cfg = await rawConfig(tenantId)
  if (!cfg.enabledAt) return []
  const done = new Set((await Invoice.find({ tenantId, kind: 'FR' }).select('saleIds').lean()).flatMap((i) => i.saleIds.map(String)))
  return (await Sale.find({ tenantId, type: 'other', status: { $ne: 'refunded' }, createdAt: { $gte: new Date(cfg.enabledAt) } }).sort({ createdAt: -1 }).lean())
    .filter((s) => isKeptCash(s) && s.amount > 0 && !done.has(String(s._id)))
}

export async function settle(tenantId, saleId, { nif = '', email = '' } = {}) {
  if (!(await rawConfig(tenantId)).enabled) throw bad('A faturação está desligada')
  if (nif && !isValidNif(nif)) throw bad('NIF inválido')
  if (email && !EMAIL_RE.test(email)) throw bad('Email inválido')
  const s = (await listToSettle(tenantId)).find((x) => String(x._id) === String(saleId))
  if (!s) throw bad('Esse valor já não está por acertar')
  const inv = await insert({ tenantId, key: `FR:${s._id}`, kind: 'FR', batchId: s.batchId || String(s._id), saleIds: [s._id], amount: roundMoney(s.amount), method: 'cash', description: describe([s]), lines: buildLines([s], [], await machineMap(tenantId)), saleDate: new Date(), nif, email })
  if (!inv) throw bad('Já foi pedido')
  return inv
}

export async function retry(tenantId, id) {
  const r = await Invoice.findOneAndUpdate({ _id: id, tenantId, status: { $in: ['error', 'review'] } }, { $set: { status: 'pending', nextTryAt: new Date(), error: '' } }, { new: true })
  if (!r) throw bad('Documento não encontrado')
  return r
}

let timer = null
export function startInvoicing(intervalMs = 60_000) {
  if (timer || !isCentral()) return
  let running = false
  timer = setInterval(async () => {
    if (running) return
    running = true
    try {
      const { runAsLeader } = await import('./leader.js')
      await runAsLeader('invoicing', 10 * 60_000, async () => {
        for (const row of await Setting.find({ key: CONFIG_KEY, 'value.enabled': true }).select('tenantId').lean()) {
          await runOnce(row.tenantId).catch((e) => console.error('[invoicing]', e.message))
        }
      })
    } catch (e) { console.error('[invoicing]', e.message) } finally { running = false }
  }, intervalMs)
  timer.unref?.()
}
