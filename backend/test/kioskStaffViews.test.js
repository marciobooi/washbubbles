import { expect } from 'chai'
import request from 'supertest'
import { startTestDb, stopTestDb, clearTestDb, buildTestApp, seedTenantAndUsers, signToken } from './setup.test-helper.js'

// The kiosk's Transacções and Auditoria, and the one permission list of the staff PIN and the master cards.
describe('Kiosk staff views and permissions', function () {
  this.timeout(20000)
  let app, tenant, admin, kiosk, cards, pos
  const kioskAuth = () => ({ Authorization: `ApiKey ${kiosk.apiKey}` })
  const save = (key, value) => request(app).post('/api/admin/settings').set({ Authorization: `Bearer ${signToken(admin)}` }).send({ key, value })
  const get = (path, pin) => request(app).get(`/api/pos/staff/${path}`).set(kioskAuth()).set('X-Staff-Pin', pin)
  const verify = (pin) => request(app).post('/api/pos/admin/verify-pin').set(kioskAuth()).send({ pin })

  before(async () => {
    await startTestDb()
    app = await buildTestApp()
    cards = await import('../src/services/staffCards.js')
    pos = await import('../src/routes/pos.js')
  })
  after(async () => { await stopTestDb() })
  beforeEach(async () => {
    await clearTestDb()
    pos._resetPinGuards(); cards._resetStaffTokens()
    ;({ tenant, admin, kiosk } = await seedTenantAndUsers())
    expect((await save('adminPin', '4821')).status).to.equal(200)
  })

  it('a PIN never configured keeps what it did and sees the audit, not the transactions', async () => {
    expect((await verify('4821')).body.permissions).to.deep.equal(cards.PIN_DEFAULT_PERMISSIONS)
    expect((await get('audit-log', '4821')).status).to.equal(200)
    expect((await get('flows', '4821')).body).to.include({ total: 0 })
    expect((await get('flows/nothing', '4821')).status).to.equal(404)
    const tx = await get('transactions', '4821')
    expect(tx.status).to.equal(403)
    expect(tx.body.code).to.equal('pin-not-allowed')
  })

  it('the PIN list is enforced on views and actions', async () => {
    expect((await save('staffPinPermissions', ['transactions', 'nonsense'])).status).to.equal(200)
    expect((await verify('4821')).body.permissions).to.deep.equal(['transactions'])
    expect((await get('transactions', '4821')).status).to.equal(200)
    for (const path of ['audit-log', 'flows', 'flows/x']) expect((await get(path, '4821')).status).to.equal(403)
    const gift = await request(app).post('/api/pos/hardware/reset-link').set(kioskAuth()).send({ pin: '4821' })
    expect(gift.status).to.equal(403)
    const close = await request(app).get('/api/pos/day-close/summary').set(kioskAuth()).set('X-Staff-Pin', '4821')
    expect(close.status).to.equal(403)
  })

  it('a wrong or missing PIN opens nothing; a master card only what is on its list', async () => {
    expect((await get('audit-log', '0000')).status).to.equal(401)
    expect((await get('audit-log', '')).status).to.equal(400)
    const token = `card:${cards.issueStaffToken(tenant._id, ['audit'])}`
    expect((await get('audit-log', token)).status).to.equal(200)
    expect((await get('transactions', token)).body.code).to.equal('card-not-allowed')
    expect((await get('transactions', `card:${cards.issueStaffToken(tenant._id)}`)).status).to.equal(200)
  })

  it('role cards get the role list, custom cards keep theirs, a card with no list does everything', () => {
    const { cards: out } = cards.cleanStaffCards({ cards: [
      { code: '1', role: 'OPERATOR', permissions: ['cash', 'machines'] },
      { code: '2', role: 'TECHNICIAN', permissions: ['machines'] },
      { code: '3', role: 'CUSTOM', permissions: ['cash'] },
      { code: '4' },
    ] })
    expect(out[0].permissions).to.deep.equal(['cash', 'machines', 'audit'])
    expect(out[1].permissions).to.deep.equal(['machines', 'key', 'reader', 'maintenance', 'audit'].filter((p) => p !== 'key'))
    expect(out[2].permissions).to.deep.equal(['cash'])
    expect(out[3]).to.not.have.property('permissions')
  })
})
