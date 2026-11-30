import { expect } from 'chai'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { startTestDb, stopTestDb, clearTestDb, buildTestApp, seedTenantAndUsers, signToken } from './setup.test-helper.js'
import { cleanStaffCards, issueStaffToken, checkStaffToken, CARD_PERMISSIONS } from '../src/services/staffCards.js'

const ID = '0123456789abcdef01234567'
// Who could reach each route BEFORE permissions existed (ADMIN could reach all): S = STAFF, T = TECHNICIAN, O = OPERATOR.
const MATRIX = {
  STO: ['get /machines'],
  ST: ['get /machines/ID', 'get /search', 'get /interfaces', 'get /interfaces/ID', 'get /peripherals'],
  O: ['get /shop-status', 'post /machines/ID/start', 'post /machines/ID/end', 'post /machines/ID/impulse', 'get /commands/ID',
    'post /day-close', 'post /hopper/refill', 'post /hopper/restore', 'post /hopper/empty', 'post /day-close/exchange',
    'post /day-close/adjust-float', 'post /day-close/payout-coins', 'post /day-close/withdraw', 'post /day-close/preview-report'],
  T: ['post /machines/ID/service', 'get /maintenance', 'put /maintenance/ID'],
  SO: ['get /day-close', 'get /day-close/summary', 'get /day-close/ID', 'get /day-close/ID/report', 'post /day-close/ID/email'],
  S: ['get /transactions', 'get /transactions/export.csv', 'get /transactions/ID', 'get /cards', 'get /cards/ID', 'get /cards/ID/history',
    'get /flows', 'get /flows/ID', 'get /analytics/revenue', 'get /analytics/revenue.csv', 'get /analytics/insights', 'get /analytics/rhythm',
    'get /analytics/machines', 'get /analytics/machines/months', 'get /kiosks/health'],
  '': ['post /machines', 'put /machines/ID', 'delete /machines/ID', 'get /users', 'post /users', 'get /users/ID', 'put /users/ID', 'delete /users/ID',
    'post /users/ID/rotate', 'post /transactions', 'post /transactions/ID/refund', 'post /credit/keep', 'post /cards', 'put /cards/ID',
    'post /cards/gift', 'post /cards/blank-reader', 'get /landing/defaults', 'get /landing/translations', 'get /legal/status',
    'post /legal/translate', 'post /landing/translate', 'get /landing/glossary', 'put /landing/glossary', 'delete /landing/glossary',
    'post /settings', 'delete /settings/x', 'get /settings', 'post /settings/logo', 'post /settings/banner-image',
    'get /ws/clients', 'post /ws/clients/disconnect', 'get /alerts/catalog', 'put /alerts/prefs', 'get /shop-mail', 'put /shop-mail',
    'post /shop-mail/test', 'get /invoicing', 'put /invoicing', 'post /invoicing/settle/ID', 'post /invoicing/retry/ID',
    'post /interfaces', 'put /interfaces/ID', 'delete /interfaces/ID', 'post /interfaces/ID/status', 'get /prices', 'get /prices/lookup',
    'get /prices/ID', 'post /prices', 'put /prices/ID', 'delete /prices/ID', 'get /coupons', 'post /coupons', 'put /coupons/ID',
    'delete /coupons/ID', 'get /marketing/opt-in-count', 'post /marketing/broadcast', 'post /peripherals', 'put /peripherals/ID',
    'delete /peripherals/ID', 'post /hardware/reinit', 'get /hardware/health', 'post /hardware/reset-link', 'post /kiosks/ID/command', 'get /audit-log', 'get /whatsapp/status', 'post /whatsapp/disconnect',
    'get /sync/status', 'post /sync/flush', 'post /sync/retry-dead', 'get /tenants'],
}

describe('Permissions', function () {
  this.timeout(60000)
  let app, tenant, admin, User
  before(async () => { await startTestDb(); app = await buildTestApp(); User = (await import('../src/models/user.js')).default })
  after(async () => { await stopTestDb() })
  beforeEach(async () => { await clearTestDb(); ({ tenant, admin } = await seedTenantAndUsers()) })

  const make = async (role, permissions, username = `u-${role}`) =>
    User.create({ username, role, permissions, password: await bcrypt.hash('x-pass-123', 10), tenantId: tenant._id })
  const as = (user, m, url, body = {}) => request(app)[m](`/api/admin${url}`).set('Authorization', `Bearer ${signToken(user)}`).send(body)

  for (const [role, letter] of [['STAFF', 'S'], ['TECHNICIAN', 'T'], ['OPERATOR', 'O'], ['CUSTOM', '-']]) {
    it(`${role} keeps exactly the routes it had`, async () => {
      const user = await make(role)
      const wrong = []
      for (const [who, routes] of Object.entries(MATRIX)) {
        for (const r of routes) {
          const [m, url] = r.split(' ')
          const res = await as(user, m, url.replaceAll('ID', ID))
          if ((res.status !== 403) !== who.includes(letter)) wrong.push(`${r} -> ${res.status}`)
        }
      }
      expect(wrong).to.deep.equal([])
    })
  }

  it('a list on the user replaces the preset, and is read from the database', async () => {
    const u = await make('STAFF', ['prices'])
    expect((await as(u, 'get', '/prices')).status).to.equal(200)
    expect((await as(u, 'get', '/cards')).status).to.equal(403)
    await User.updateOne({ _id: u._id }, { permissions: ['cards.view'] })
    expect((await as(u, 'get', '/cards')).status).to.equal(200)
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${signToken(u)}`)
    expect(me.body.permissions).to.deep.equal(['cards.view'])
  })

  it('a website user reads and writes only the website settings', async () => {
    const u = await make('CUSTOM', ['website'])
    const Setting = (await import('../src/models/setting.js')).default
    await Setting.create({ tenantId: tenant._id, key: 'staffCards', value: {} })
    await Setting.create({ tenantId: tenant._id, key: 'banners', value: [] })
    expect((await as(u, 'get', '/settings')).body.map((s) => s.key)).to.deep.equal(['banners'])
    expect((await as(u, 'get', '/settings/banners')).status).to.equal(200)
    expect((await as(u, 'post', '/settings', { key: 'branding.companyName', value: 'x' })).status).to.equal(200)
    for (const key of ['adminPin', 'staffCards', 'payments.mbway.apiKey']) {
      expect((await as(u, 'get', `/settings/${key}`)).status, key).to.equal(403)
      expect((await as(u, 'post', '/settings', { key, value: '1' })).status, key).to.equal(403)
      expect((await as(u, 'delete', `/settings/${key}`)).status, key).to.equal(403)
    }
  })

  it('the PIN and the master cards need `staff`, not `settings`', async () => {
    const s = await make('CUSTOM', ['settings'], 'sets')
    const k = await make('CUSTOM', ['staff'], 'keys')
    const Setting = (await import('../src/models/setting.js')).default
    await Setting.create({ tenantId: tenant._id, key: 'staffCards', value: { enabled: true, cards: [{ code: '123', label: 'x' }] } })
    await Setting.create({ tenantId: tenant._id, key: 'wifi.ssid', value: 'x' })
    for (const key of ['adminPin', 'adminPin.history', 'staffCards', 'staffPinEnabled', 'kioskPinVisible']) {
      expect((await as(s, 'get', `/settings/${key}`)).status, key).to.equal(403)
      expect((await as(s, 'post', '/settings', { key, value: '1' })).status, key).to.equal(403)
      expect((await as(s, 'delete', `/settings/${key}`)).status, key).to.equal(403)
    }
    expect((await as(s, 'post', '/staff-cards/write')).status).to.equal(403)
    expect((await as(s, 'post', '/staff-cards/blank', { code: '123' })).status).to.equal(403)
    expect((await as(s, 'get', '/settings')).body.map((r) => r.key)).to.not.include('staffCards')
    expect((await as(k, 'get', '/settings')).body.map((r) => r.key)).to.deep.equal(['staffCards'])
    expect((await as(k, 'get', '/settings/staffCards')).status).to.equal(200)
    expect((await as(k, 'post', '/settings', { key: 'adminPin', value: '4821' })).status).to.equal(200)
    expect((await as(k, 'post', '/settings', { key: 'wifi.ssid', value: 'y' })).status).to.equal(403)
    expect((await as(k, 'get', '/settings/wifi.ssid')).status).to.equal(403)
  })

  it('someone with `users` who is not an admin cannot escalate', async () => {
    const boss = await make('CUSTOM', ['users', 'prices'], 'boss')
    const strong = await make('CUSTOM', ['settings'], 'strong')
    const mk = (body) => as(boss, 'post', '/users', { username: `n${Math.random()}`, password: 'long-pass-1', ...body })
    expect((await mk({ role: 'ADMIN' })).status).to.equal(403)
    expect((await mk({ role: 'KIOSK' })).status).to.equal(403)
    expect((await mk({ role: 'STAFF' })).status).to.equal(403)
    expect((await mk({ role: 'CUSTOM', permissions: ['settings'] })).status).to.equal(403)
    expect((await mk({ role: 'CUSTOM', permissions: ['nope'] })).status).to.equal(400)
    expect((await mk({ role: 'CUSTOM', permissions: ['prices'] })).status).to.equal(200)
    for (const target of [await make('ADMIN', undefined, 'shopadmin'), strong]) {
      expect((await as(boss, 'put', `/users/${target._id}`, { password: 'stolen-pass-1' })).status).to.equal(403)
      expect((await as(boss, 'delete', `/users/${target._id}`)).status).to.equal(403)
      expect((await as(boss, 'post', `/users/${target._id}/rotate`)).status).to.equal(403)
    }
    expect((await as(boss, 'put', `/users/${boss._id}`, { permissions: ['users', 'settings'] })).status).to.equal(403)
  })

  it('a superadmin is "not found" to anyone who is not one', async () => {
    const root = await make('SUPERADMIN', undefined, 'root')
    const boss = await make('CUSTOM', ['users'], 'boss')
    for (const who of [await make('ADMIN', undefined, 'shopadmin'), boss]) {
      expect((await as(who, 'get', `/users/${root._id}`)).status).to.equal(404)
      expect((await as(who, 'put', `/users/${root._id}`, { username: 'z' })).status).to.equal(404)
      expect((await as(who, 'delete', `/users/${root._id}`)).status).to.equal(404)
      expect((await as(who, 'post', `/users/${root._id}/rotate`)).status).to.equal(404)
    }
    expect((await as(root, 'get', `/users/${root._id}`)).status).to.equal(200)
  })

  it('changing the role without a list goes back to the preset; same role keeps the list', async () => {
    const u = await make('STAFF', ['prices'])
    await as(admin, 'put', `/users/${u._id}`, { role: 'STAFF' })
    expect([...(await User.findById(u._id)).permissions]).to.deep.equal(['prices'])
    const r = await as(admin, 'put', `/users/${u._id}`, { role: 'TECHNICIAN' })
    expect(r.body.permissions).to.deep.equal(['machines.view', 'maintenance'])
    expect((await User.findById(u._id)).toObject()).to.not.have.property('permissions')
  })

  it('a master card without a list does everything; with a list, only that', () => {
    const { cards } = cleanStaffCards({ cards: [{ code: '1', label: 'a' }, { code: '2', label: 'b', role: 'CUSTOM', permissions: ['cash', 'bad'] }] })
    expect(cards[0]).to.not.have.property('permissions')
    expect(cards[1]).to.include({ role: 'CUSTOM' })
    expect(cards[1].permissions).to.deep.equal(['cash'])
    expect(checkStaffToken('t', `card:${issueStaffToken('t')}`).permissions).to.deep.equal(CARD_PERMISSIONS)
    expect(checkStaffToken('t', `card:${issueStaffToken('t', ['cash'])}`).permissions).to.deep.equal(['cash'])
    expect(checkStaffToken('t', 'card:nope')).to.equal(null)
  })

  it('on the kiosk a card token is refused where the card lacks the permission', async () => {
    const kiosk = await User.findOne({ tenantId: tenant._id, role: 'KIOSK' })
    const pin = `card:${issueStaffToken(tenant._id, ['machines'])}`
    const post = (url) => request(app).post(`/api/pos${url}`).set('Authorization', `Bearer ${signToken(kiosk)}`).send({ pin })
    for (const url of ['/day-close', '/day-close/withdraw', '/day-close/exchange', '/hopper/refill', '/hopper/empty', '/card/gift', '/central-key', '/hardware/reset-link']) {
      const r = await post(url)
      expect(r.status, url).to.be.oneOf([403, 404, 409])
      if (r.status === 403) expect(r.body.error, url).to.match(/permissão|só|loja/i)
    }
    expect((await post(`/staff/machines/${ID}/start`)).status).to.not.equal(403)
    expect((await post('/admin/verify-pin')).status).to.equal(200)
  })
})
