import { expect } from 'chai'
import request from 'supertest'
import { startTestDb, stopTestDb, clearTestDb, buildTestApp, seedTenantAndUsers, signToken } from './setup.test-helper.js'
import { resetSoleTenantCache } from '../src/middleware/tenant.js'
import { resetDomainCache } from '../src/services/tenantDomains.js'

describe('Kiosk type of a shop', function () {
  this.timeout(60000)
  let app, tok, Tenant, first
  before(async () => {
    await startTestDb(); await clearTestDb()
    app = await buildTestApp()
    const { admin } = await seedTenantAndUsers()
    first = admin.tenantId
    Tenant = (await import('../src/models/tenant.js')).default
    await Tenant.init()
    tok = signToken(admin)
    resetSoleTenantCache(); resetDomainCache()
  })
  after(async () => { await stopTestDb() })
  const post = (url, body) => request(app).post(url).set({ Authorization: `Bearer ${tok}` }).send(body)

  it('a shop saved without the field is a laundry', async () => {
    await Tenant.collection.updateOne({ _id: first }, { $unset: { type: '' } })
    resetSoleTenantCache()
    const r = await request(app).get('/api/pos/kiosk-info').set('X-Tenant-Id', String(first))
    expect(r.body).to.deep.equal({ type: 'laundry' })
  })

  it('defaults to laundry, keeps the chosen type and publishes it', async () => {
    expect((await post('/api/admin/stores', { name: 'Sem tipo' })).body.tenant.type).to.equal('laundry')
    const r = await post('/api/admin/stores', { name: 'Barbearia', type: 'hair_dresser' })
    expect(r.body.tenant.type).to.equal('hair_dresser')
    const info = await request(app).get('/api/pos/kiosk-info').set('X-Tenant-Id', r.body.tenant._id)
    expect(info.body).to.deep.equal({ type: 'hair_dresser' })
  })

  it('refuses an unknown type in all three creation paths, creating nothing', async () => {
    const n = await Tenant.countDocuments()
    expect((await post('/api/admin/stores', { name: 'X', type: 'bank' })).status).to.equal(400)
    expect((await post('/api/admin/tenants', { name: 'X', slug: 'x1', type: 'bank' })).status).to.equal(400)
    const wizard = { tenant: { name: 'X', slug: 'x2', type: 'bank' }, admin: { username: 'xa', password: 'secret123' }, kiosk: { username: 'xk' } }
    expect((await post('/api/admin/setup/tenant-complete', wizard)).status).to.equal(400)
    expect(await Tenant.countDocuments()).to.equal(n)
  })

  it('cannot be changed after creation', async () => {
    const t = await Tenant.create({ name: 'R', slug: 'r1', type: 'restaurant' })
    await Tenant.findByIdAndUpdate(t._id, { type: 'snack_bar' })
    expect((await Tenant.findById(t._id).lean()).type).to.equal('restaurant')
  })
})
