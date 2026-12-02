import { DEFAULT_KIOSK_TYPE } from '../utils/kioskTypes.js'
import { getEmailBrand } from '../services/emailBrand.js'
import express from 'express'
import { shopOnly } from '../middleware/shopOnly.js'
import Machine from '../models/machine.js'
import Sale from '../models/sale.js'
import Setting from '../models/setting.js'
import Price from '../models/price.js'
import { requireKiosk, requireKioskOrAdmin, requireAdmin } from '../middleware/auth.js'
import { broadcastMachines, broadcastMachine, broadcastHardwareEvent } from '../wsServer.js'
import { withTenant } from '../services/tenant.js'
import { roundMoney, parseAmount } from '../utils/money.js'
import { creditCard, debitCard, SPENDABLE } from '../services/cardBalance.js'
import { cardLookupLimiter, adminPinLimiter } from '../middleware/rateLimits.js'
import { limitKey, _resetLimitKeys } from '../middleware/limitKey.js'
import { flowRoute } from '../services/flows.js'
import crypto from 'crypto'
import coinMachine from '../services/coinMachine.js'
import { promoIsActive, cardNotInReader } from './gateways.js'
import { sendAlert } from '../services/alerts.js'
import { sendMail } from '../services/mailer.js'
import { renderEmailHtml, escapeHtml } from '../services/emailTemplate.js'

const router = express.Router()

/**
 * Look for an already-recorded sale with this client-supplied operation id.
 *
 * The kiosk's checkout can partially fail — recharges are posted first, then the
 * machine payments, and a 409 on a busy machine aborts the rest. The customer
 * then taps "pay" again. Without a stable idempotency key each retry re-posts
 * the recharges, crediting the card again every time.
 *
 * @returns the existing Sale, or null when this is a first attempt.
 */
async function findByLocalId(SaleT, localId) {
  if (!localId) return null
  return SaleT.findOne({ 'metadata.localId': String(localId) })
}

// POS routes are public (can be configured to use token if required)
const getMachineStatus = async (req, res) => {
  const MachineT = withTenant(Machine, req)
  const machines = await MachineT.find().sort({ createdAt: 1 })
  const data = machines.map((m) => ({ id: m.id, name: m.name, status: m.status, cycle: m.cycle }))
  res.json(data)
}

router.get('/machine-status', getMachineStatus)

// GET /pos/connection — is this shop talking to the central server right now, and how much is still
// waiting to be sent? Drives the small online/offline badge on the kiosk. `enabled:false` = a
// standalone install with no central server: nothing to show.
router.get('/connection', requireKioskOrAdmin, async (req, res) => {
  const rc = coinMachine.remoteCommands
  if (!rc) return res.json({ enabled: false, online: null, pending: 0 })
  const conn = rc.connection()
  let pending = 0
  try { pending = (await coinMachine.uplink?.status?.())?.pending || 0 } catch { /* the badge must never fail */ }
  res.json({ ...conn, pending })
})
// Alias used by frontend hook: `/api/machine`
router.get('/machine', getMachineStatus)

// Public price lookup endpoint for POS kiosk display (no auth required)
router.get('/prices/lookup', async (req, res) => {
  const { type, weight } = req.query
  if (!type || !weight) return res.status(400).json({ error: 'Missing type or weight' })
  const PriceT = withTenant(Price, req)
  const price = await PriceT.findOne({ type, weight: Number(weight) })
  if (!price) return res.status(404).json({ error: 'Price not found for this type/weight' })
  res.json(price)
})

// Kiosk-only machines list: returns richer machine objects and accepts optional `type` query
// This endpoint requires a kiosk API key (`x-api-key` header or `Authorization: ApiKey <key>`).
// Kiosks should use this to fetch machine metadata; status changes (occupy/free) are performed via /pos/sale.
router.get('/machines', requireKiosk, async (req, res) => {
  const typeFilter = req.query.type
  const MachineT = withTenant(Machine, req)
  const machines = await MachineT.find().sort({ createdAt: 1 })
  let data = machines.map((m) => ({
    _id: m._id,
    id: m.id,
    name: m.name,
    number: m.number,
    weight: m.weight,
    price: m.price,
    loyaltyPrice: m.loyaltyPrice,
    status: m.status,
    statusText: m.statusText,
    type: m.type,
    icon: m.icon,
    // Minutes per block of a dryer (the price is per block) and the operator's out-of-service flag:
    // the payment window shows the time and the kiosk list greys the machine out.
    tImp: m.tImp,
    outOfService: Boolean(m.outOfService),
    serviceStatus: m.serviceStatus || null,
  }))
  if (typeFilter) data = data.filter((m) => (m.type || 'wash') === String(typeFilter))
  res.json(data)
})

// Operator only: it books a sale and marks the machine busy on the caller's word (no cash checked, no machine started).
// The kiosk pays through /gateways/cash/pay and /gateways/card/pay.
router.post('/sale', requireAdmin, async (req, res) => {
  const { machineId, amount, items, method, inserted, type, cardCode, cardId, batchId, localId } = req.body
  if (!machineId || !items) return res.status(400).json({ error: 'Missing parameters' })

  // Replay of a retried checkout — do not charge the card a second time.
  const existingSale = await findByLocalId(withTenant(Sale, req), localId)
  if (existingSale) {
    const m = await withTenant(Machine, req).findById(existingSale.machineId)
    return res.json({ sale: existingSale, machine: m, card: null, status: 'duplicate' })
  }

  const parsedSale = parseAmount(amount)
  if (!parsedSale.ok) return res.status(400).json({ error: parsedSale.error })
  const saleAmount = parsedSale.value

  // Only accept 'card' or 'cash' as payment methods from clients
  if (method && !['card', 'cash'].includes(String(method))) return res.status(400).json({ error: 'Unsupported payment method' })

  // Ensure machine exists
  const MachineT = withTenant(Machine, req)
  const machine = await MachineT.findById(machineId)
  if (!machine) return res.status(404).json({ error: 'Machine not found' })

  // Prevent occupying a machine that is already working
  if (machine.status === 'working') {
    return res.status(409).json({ error: 'Machine already in use' })
  }
  if (machine.outOfService || machine.status === 'offline' || machine.status === 'fault') {
    return res.status(409).json({ error: 'Machine out of service' })
  }

  // If card specified and method is card, deduct from card balance.
  // Atomic: the sufficiency check and the debit are one update, so two kiosks
  // hitting the same card cannot both read the old balance and each get a wash.
  let card = null
  if ((cardId || cardCode) && method === 'card') {
    const Card = (await import('../models/card.js')).default
    const CardT = withTenant(Card, req)
    const filter = cardId ? { _id: cardId } : { code: cardCode }
    card = await debitCard(CardT, filter, saleAmount)
    if (!card) {
      // Null means missing, not yet activated, or underfunded — say which.
      const exists = await CardT.findOne(filter)
      if (!exists) return res.status(404).json({ error: 'Card not found' })
      if (exists.status === 'pending_write') {
        return res.status(409).json({ error: 'Card is not activated yet — insert it in the reader first', status: exists.status })
      }
      if (exists.status === 'blocked') return res.status(409).json({ error: 'Card is blocked' })
      return res.status(400).json({ error: 'Insufficient balance', balance: exists.balance })
    }
  }

  // Compute inserted/change defaults and create sale. `change` is always derived,
  // never taken from the request body — a client-supplied change value is a
  // request to empty the hopper.
  const parsedInserted = parseAmount(inserted, { allowZero: true })
  const insertedNum = parsedInserted.ok ? parsedInserted.value : 0
  const changeNum = roundMoney(Math.max(0, insertedNum - saleAmount))
  const SaleT = withTenant(Sale, req)
  const sale = await SaleT.create({ machineId, amount: saleAmount, items, method, batchId, inserted: insertedNum, change: changeNum, type: type || 'payment', cardId: card ? card._id : undefined, cardCode: card ? card.code : (cardCode || undefined), metadata: localId ? { localId: String(localId) } : undefined })

  // Update machine: increment cycle and mark as occupied after successful payment
  await MachineT.findByIdAndUpdate(machineId, { $inc: { cycle: 1 }, $set: { status: 'working', statusText: 'Ocupado' } })

  const updated = await MachineT.findById(machineId)
  // broadcast single updated machine so clients refresh quickly
  try { await broadcastMachine(updated) } catch (e) { console.error('[pos] broadcastMachine error', e) }

  res.json({ sale, machine: updated, card })
})

/**
 * Check a staff PIN against the tenant's configured `adminPin` setting.
 *
 * Shared by `/admin/verify-pin` (the kiosk UI's own gate check) and any route
 * that should not trust a kiosk apiKey alone — an apiKey extracted from a
 * compromised terminal's stored config is still just a kiosk credential; the
 * PIN is the second factor a physical operator has to actually be there and
 * know. Compared in constant time, since a short numeric PIN is otherwise
 * brute-forcible in minutes.
 */
const pinMailed = new Map() // shop + the PIN's date + subject -> sent (one e-mail per PIN, not one per use)
function pinMail(tenantId, setAt, subject, text) {
  const k = `${tenantId}:${setAt}:${subject}`
  if (pinMailed.has(k)) return
  pinMailed.set(k, true)
  import('../services/alerts.js').then(({ sendAlertForTenant }) => sendAlertForTenant(tenantId, subject, text)).catch(() => {})
}

// `perm`: what the action needs (services/staffCards.js): the master card has its own list, the PIN has `staffPinPermissions`.
async function checkAdminPin(req, pin, perm) {
  if (typeof pin !== 'string' || !pin) return { ok: false, status: 400, error: 'Missing pin' }

  // A master card was put in the reader: its token stands in for the PIN (see services/staffCards.js).
  if (typeof pin === 'string' && pin.startsWith('card:')) {
    const { checkStaffToken } = await import('../services/staffCards.js')
    const card = checkStaffToken(req.tenantId, pin)
    if (!card) return { ok: false, status: 401, error: 'Cartão de staff expirado. Volte a pôr o cartão no leitor.' }
    if (perm && !card.permissions.includes(perm)) return { ok: false, status: 403, code: 'card-not-allowed', error: 'Este cartão não tem permissão para esta ação' }
    return { ok: true, permissions: card.permissions }
  }
  const SettingT = withTenant(Setting, req)
  // The admin may turn the PIN off (Definições > Quiosque): then only a master card opens the staff area.
  if ((await SettingT.findOne({ key: 'staffPinEnabled' }).lean())?.value === false) return { ok: false, status: 403, code: 'pin-disabled', error: 'O PIN de staff está desativado: use o cartão-mestre.' }
  const row = await SettingT.findOne({ key: 'adminPin' })
  const expected = row ? String(row.value ?? '') : ''

  // Fail closed: with no PIN configured, staff actions stay locked.
  if (!expected) return { ok: false, status: 409, error: 'No admin PIN is configured for this site', configured: false }

  const { verifyPin } = await import('../services/staffPin.js')
  if (!(await verifyPin(expected, pin))) return { ok: false, status: 401, error: 'Invalid PIN' }

  // The right PIN, but older than a week: it no longer opens anything until a new one is made in the admin.
  const { pinAge, PIN_SET_AT } = await import('../services/staffPin.js')
  const age = pinAge((await SettingT.findOne({ key: PIN_SET_AT }).lean())?.value)
  if (age.expired) {
    pinMail(req.tenantId, age.setAt, 'PIN de staff expirado', 'O PIN de staff expirou e foi usado no quiosque sem efeito. Crie um PIN novo no admin (Definições → Staff) para o staff voltar a ter acesso.')
    return { ok: false, status: 410, code: 'pin-expired', error: 'PIN expirado. Crie um PIN novo no admin.' }
  }
  if (age.daysLeft === 1) pinMail(req.tenantId, age.setAt, 'O PIN de staff expira amanhã', 'O PIN de staff expira em menos de 24 horas. Crie um PIN novo no admin (Definições → Staff) e passe-o aos funcionários.')

  const { cleanPinPermissions } = await import('../services/staffCards.js')
  const permissions = cleanPinPermissions((await SettingT.findOne({ key: 'staffPinPermissions' }).lean())?.value)
  if (perm && !permissions.includes(perm)) return { ok: false, status: 403, code: 'pin-not-allowed', error: 'O PIN de staff não tem permissão para esta ação' }
  return { ok: true, permissions }
}

/**
 * POST /pos/admin/renew-pin — the staff PIN has expired (it is renewed every Monday): the person at the kiosk types the old PIN
 * (already proven by the 410 answer), a new one and its confirmation. The central server, which holds the PIN, is asked first; only
 * if it accepts is the new PIN written on this PC. Without a central server (a standalone PC) it is written here.
 */
router.post('/admin/renew-pin', adminPinLimiter, requireKiosk, async (req, res) => {
  const { pin, newPin, confirm } = req.body || {}
  if (typeof newPin !== 'string' || newPin !== confirm) return res.status(400).json({ error: 'Os dois PIN não são iguais', code: 'mismatch' })
  const { renewExpiredPin } = await import('../services/staffPin.js')
  const SettingT = withTenant(Setting, req)
  const check = await renewExpiredPin(SettingT, pin, newPin, { write: false })
  if (!check.ok) return res.status(check.status).json({ error: check.error, code: check.code })
  const { hasCentral, relayPinRenewal } = await import('../services/pinRenewClient.js')
  if (hasCentral()) {
    const sent = await relayPinRenewal({ oldPin: pin, newPin })
    if (!sent.ok) return res.status(sent.status).json({ error: sent.error, code: sent.code })
  }
  const done = await renewExpiredPin(SettingT, pin, newPin)
  // the central server may already have sent the new PIN down to this PC by now: then there is nothing left to write here
  if (!done.ok && done.code !== 'invalid-pin' && done.code !== 'pin-valid') return res.status(done.status).json({ error: done.error, code: done.code })
  try { const { logAction } = await import('../services/auditLog.js'); logAction(req, 'staff_pin.renewed_at_kiosk', 'Setting', 'adminPin', { by: 'kiosk (old PIN had expired)' }) } catch { /* the trail must not undo a saved PIN */ }
  res.json({ ok: true })
})

/**
 * POST /pos/admin/verify-pin
 *
 * Confirms the operator's admin PIN so the kiosk can unlock staff-only actions
 * (manual payment when the coin acceptor or card reader is down).
 *
 * The PIN is verified server-side and never sent to the client: shipping it to a
 * renderer on a public terminal would make the gate decorative.
 */
router.post('/admin/verify-pin', adminPinLimiter, requireKiosk, async (req, res) => {
  const result = await checkAdminPin(req, req.body.pin)
  if (!result.ok) return res.status(result.status).json({ error: result.error, ...(result.code ? { code: result.code } : {}), ...(result.configured === false ? { configured: false } : {}) })
  res.json({ ok: true, permissions: result.permissions })
})

/**
 * GET /pos/day-close/summary, POST /pos/day-close
 *
 * Lets staff close the cash session directly from the kiosk, not only from the
 * admin dashboard — same wizard, same reconciliation logic
 * (`services/dayClose.js`), just reachable with a kiosk token.
 *
 * The summary is read-only (today's running totals) and needs no more than the
 * kiosk's own credential. Actually WRITING the close is gated behind the staff
 * PIN a second time, server-side — a kiosk apiKey lifted from a compromised
 * terminal's stored config is still just a kiosk credential, and unlike a
 * payment it can't be undone by a chargeback: a bogus reconciliation record
 * corrupts the books. The PIN is the proof a physical operator is actually
 * there. An admin token skips this — the admin JWT is already that credential,
 * and the dashboard's own close route asks for no PIN either.
 */
router.get('/day-close/summary', requireKioskOrAdmin, async (req, res) => {
  // The till of the day is for the staff: from the kiosk it needs the PIN (header X-Staff-Pin), as the close itself does.
  if (req.userModel?.role === 'KIOSK') { req.body = { ...(req.body || {}), pin: String(req.headers['x-staff-pin'] || '') }; if (!(await requireStaffPin(req, res, 'cash'))) return }
  const { getDayCloseSummary } = await import('../services/dayClose.js')
  res.json(await getDayCloseSummary(req))
})

// Hopper reinforcement from the kiosk: staff PIN, like the day close (a kiosk key alone cannot move money).
router.post('/hopper/refill', requireKioskOrAdmin, async (req, res) => {
  if (req.userModel?.role === 'KIOSK') {
    const pinCheck = await checkAdminPin(req, req.body.pin, 'cash')
    if (!pinCheck.ok) return res.status(pinCheck.status).json({ error: pinCheck.error })
  }
  const { refillHopper } = await import('../services/hopperRefill.js')
  const { status, body } = await refillHopper(req, req.body || {})
  res.status(status).json(body)
})

// The same cash and hopper actions as the admin's, for the person at the kiosk: staff PIN, like the close itself.
const kioskPin = async (req, res) => {
  if (req.userModel?.role !== 'KIOSK') return true
  const pinCheck = await checkAdminPin(req, req.body?.pin, 'cash')
  if (!pinCheck.ok) { res.status(pinCheck.status).json({ error: pinCheck.error, ...(pinCheck.code ? { code: pinCheck.code } : {}) }); return false }
  return true
}
router.post('/day-close/exchange', requireKioskOrAdmin, async (req, res) => {
  if (!(await kioskPin(req, res))) return
  const { createCashExchange } = await import('../services/dayClose.js')
  const { status, body } = await createCashExchange(req, req.body || {})
  res.status(status).json(body)
})
router.post('/hopper/restore', requireKioskOrAdmin, async (req, res) => {
  if (!(await kioskPin(req, res))) return
  const { restoreHopper } = await import('../services/hopperRefill.js')
  const { status, body } = await restoreHopper(req, req.body || {})
  res.status(status).json(body)
})
// Empty the hopper into the tray (a container under it): on the shop PC it runs right here.
router.post('/hopper/empty', requireKioskOrAdmin, async (req, res) => {
  if (!(await kioskPin(req, res))) return
  if (req.body?.confirm !== true) return res.status(400).json({ error: 'Confirme o esvaziamento' })
  const { default: coinMachine } = await import('../services/coinMachine.js')
  if (!coinMachine.running) return res.status(409).json({ error: 'O hopper só se esvazia na loja' })
  const r = await coinMachine.emptyHopper()
  const { logAction } = await import('../services/auditLog.js')
  logAction(req, 'hopper.empty', 'Peripheral', null, { dispensed: r.dispensed, error: r.error, by: 'staff PIN (kiosk)' })
  res.json({ queued: false, ...r })
})

// The coins of the bank deposit paid out by the hopper: from the kiosk with the staff PIN, like the close itself.
router.post('/day-close/payout-coins', requireKioskOrAdmin, async (req, res) => {
  if (req.userModel?.role === 'KIOSK') {
    const pinCheck = await checkAdminPin(req, req.body.pin, 'cash')
    if (!pinCheck.ok) return res.status(pinCheck.status).json({ error: pinCheck.error, ...(pinCheck.code ? { code: pinCheck.code } : {}) })
  }
  const { payOutBankCoins } = await import('../services/dayClose.js')
  const { status, body } = await payOutBankCoins(req, req.body?.amount)
  res.status(status).json(body)
})

// Cash taken out of the machine between closes: from the kiosk with the staff PIN, like the close itself.
router.post('/day-close/withdraw', requireKioskOrAdmin, async (req, res) => {
  if (req.userModel?.role === 'KIOSK') {
    const pinCheck = await checkAdminPin(req, req.body.pin, 'cash')
    if (!pinCheck.ok) return res.status(pinCheck.status).json({ error: pinCheck.error, ...(pinCheck.code ? { code: pinCheck.code } : {}) })
  }
  const { createCashWithdrawal } = await import('../services/dayClose.js')
  const { status, body } = await createCashWithdrawal(req, req.body || {})
  res.status(status).json(body)
})

router.post('/day-close', requireKioskOrAdmin, async (req, res) => {
  if (req.userModel?.role === 'KIOSK') {
    const pinCheck = await checkAdminPin(req, req.body.pin, 'cash')
    if (!pinCheck.ok) return res.status(pinCheck.status).json({ error: pinCheck.error })
  }
  const { createDayClose } = await import('../services/dayClose.js')
  const { status, body } = await createDayClose(req, req.body)
  res.status(status).json(body)
})

// POST /day-close/:id/email — email a Z-report summary of one close. From the kiosk it needs the staff PIN: the report
// shows the shop's takings and goes to whatever address is typed.
router.post('/day-close/:id/email', requireKioskOrAdmin, async (req, res) => {
  if (req.userModel?.role === 'KIOSK' && !(await requireStaffPin(req, res, 'cash'))) return
  const { emailDayCloseReceipt } = await import('../services/dayClose.js')
  const { status, body } = await emailDayCloseReceipt(req, req.params.id, req.body?.email)
  res.status(status).json(body)
})

// The e-mail to pre-fill on a receipt popup: ONLY the e-mail of the card this very sale was paid with. The screen used to guess it from
// "the card in the reader", which goes stale when a card-removed message is missed, and then showed the PREVIOUS customer's e-mail to
// the next one (2026-11-03). A cash sale, or a sale of another shop, has no hint.
router.get('/receipt-hint/:batchId', requireKiosk, async (req, res) => {
  const on = !!(await withTenant(Setting, req).findOne({ key: 'invoicing.public' }).lean())?.value?.enabled
  // spend with a loyalty card is not invoiced (the money was invoiced at the top-up): that sale keeps the plain receipt
  const invoicing = on && !(await withTenant(Sale, req).findOne({ batchId: String(req.params.batchId), method: 'card' }).select('_id').lean())
  const sale = await withTenant(Sale, req).findOne({ batchId: String(req.params.batchId), cardCode: { $exists: true, $ne: '' }, method: 'card' }).select('cardCode').lean()
  if (!sale) return res.json({ email: '', invoicing })
  const Card = (await import('../models/card.js')).default
  const card = await withTenant(Card, req).findOne({ code: sale.cardCode }).select('email').lean()
  const email = String(card?.email || '').trim()
  res.json({ email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '', invoicing })
})

// "Refresh the kiosk screens": called by the shop PC's updater when an update is done (kiosk key). Every screen of the shop reloads as
// soon as nobody is touching it (src/lib/autoReload.js).
// Is a customer in the middle of something? The updater on the shop PC asks before it restarts the backend (scripts/kiosk-update.ps1):
// money in the session, a refund or dryer impulses on their way, or an MB WAY payment between the request and the delivery.
router.get('/busy', requireKiosk, async (req, res) => {
  const reasons = []
  try {
    if (coinMachine.running) {
      const st = coinMachine.client?.getState?.() || {}
      if (roundMoney(st.balance || 0) > 0) reasons.push('cash')
      if (st.hasCard) reasons.push('card')
      if (coinMachine.refunding) reasons.push('refund')
      if (coinMachine.impulseJobs > 0) reasons.push('impulses')
    }
    // a customer's flow is still open (it closes by itself ~90 s after the last step): restarting now would mark it 'interrupted' (orange)
    const flows = await import('../services/flows.js')
    if (flows.hasRecentOpen()) reasons.push('flow')
    const MbwayPayment = (await import('../models/mbwayPayment.js')).default
    if (await MbwayPayment.exists({ tenantId: req.tenantId, status: { $in: ['pending', 'paid'] }, createdAt: { $gt: new Date(Date.now() - 15 * 60 * 1000) } })) reasons.push('mbway')
  } catch (e) { console.error('[pos] busy check:', e.message) }
  res.json({ busy: reasons.length > 0, reasons })
})

router.post('/screen-reload', requireKiosk, (req, res) => {
  broadcastHardwareEvent(req.tenantId, 'screen:reload', {})
  res.json({ ok: true })
})

// The kiosk screen crashed (a render error the customer would have seen as a white screen): keep it and tell the shop. Once every
// 10 minutes per shop at most for the e-mail, every report in the audit trail (bounded).
const crashMail = new Map()
router.post('/client-error', requireKiosk, async (req, res) => {
  const b = req.body || {}
  const detail = { message: String(b.message || '').slice(0, 400), stack: String(b.stack || '').slice(0, 1500), component: String(b.component || '').slice(0, 800), page: String(b.page || '').slice(0, 120) }
  const AuditLogModel = (await import('../models/auditLog.js')).default
  await AuditLogModel.create({ tenantId: req.tenantId, actorUsername: req.userModel.username, action: 'kiosk.client_error', targetType: 'User', targetId: String(req.userModel._id), details: detail })
  const key = String(req.tenantId)
  if (Date.now() - (crashMail.get(key) || 0) > 10 * 60_000) {
    crashMail.set(key, Date.now())
    const { sendAlertForTenant } = await import('../services/alerts.js')
    sendAlertForTenant(req.tenantId, 'Erro no ecrã do quiosque', `O ecrã do quiosque teve um erro e reiniciou sozinho.\nPágina: ${detail.page}\nErro: ${detail.message}`).catch(() => {})
  }
  res.json({ ok: true })
})

// Card recharge / top-up (kiosk) — stored as a transaction without a machine reference
// Card recharge / top-up (kiosk) — stored as a transaction and optionally attached to a loyalty card
router.post('/recharge', requireKiosk, shopOnly, flowRoute('Pedido de carregamento de cartão', { type: 'recharge_requested', method: 'cash' }), async (req, res) => {
  const { amount, items, method, inserted, cardCode, cardId, batchId, localId } = req.body

  // Recharges are always card-based in this system
  if (method && String(method) !== 'card') return res.status(400).json({ error: 'Recharges must be performed with method "card"' })

  const parsedAmount = parseAmount(amount)
  if (!parsedAmount.ok) return res.status(400).json({ error: parsedAmount.error })
  const rechargeAmount = parsedAmount.value

  const parsedInserted = parseAmount(inserted == null ? rechargeAmount : inserted)
  if (!parsedInserted.ok) return res.status(400).json({ error: `inserted: ${parsedInserted.error}` })
  const insertedNum = parsedInserted.value

  if (insertedNum < rechargeAmount) {
    return res.status(400).json({ error: 'Inserted amount is less than the recharge amount' })
  }
  // On the shop PC the cash really inserted is known: no recharge without it, and the cash is spent by this recharge.
  if (coinMachine.running) {
    const st = coinMachine.client?.getState?.() || {}
    const have = roundMoney(st.balance || 0)
    if (insertedNum > have + 0.005 || have + 0.005 < rechargeAmount) {
      return res.status(409).json({ error: 'Insert the cash first', code: 'cash-not-inserted', inserted: have })
    }
    coinMachine.client.restoreBalances({ balance: roundMoney(Math.max(0, have - insertedNum)), balanceCard: st.balanceCard })
  }
  // Change is always derived here, never taken from the request — a client-supplied
  // `change` is a request to empty the hopper.
  const changeAmount = roundMoney(insertedNum - rechargeAmount)

  // Both models must be tenant-scoped: without it a kiosk key from tenant A can
  // top up tenant B's card by id or code.
  const Card = (await import('../models/card.js')).default
  const CardT = withTenant(Card, req)
  const SaleT = withTenant(Sale, req)

  // Replay of a retried checkout — return the original result, credit nothing.
  const alreadyDone = await findByLocalId(SaleT, localId)
  if (alreadyDone) {
    const existingCard = alreadyDone.cardId ? await CardT.findById(alreadyDone.cardId) : null
    return res.json({ sale: alreadyDone, card: existingCard, change: alreadyDone.change, changeDispensed: true, status: 'duplicate' })
  }

  // If card specified, update its balance
  let card = null
  if (cardId || cardCode) {
    const filter = cardId ? { _id: cardId } : { code: cardCode }
    card = await CardT.findOne(filter)
    if (!card && cardCode) {
      // create card implicitly when code provided (CardT.create() injects tenantId automatically)
      card = await CardT.create({ code: cardCode, balance: 0 })
    }
    if (card) {
      // Atomic credit — a concurrent recharge on the same card must not be lost.
      card = await creditCard(CardT, { _id: card._id }, rechargeAmount)
    }
  }

  // Record the sale BEFORE any coin leaves the machine. If this throws, no change
  // has been dispensed yet; the reverse ordering left coins in the customer's hand
  // with no Sale row, which shows up at day-close as an unexplainable shortage.
  const sale = await SaleT.create({
    amount: rechargeAmount,
    items,
    method: 'cash', // money in is always cash (the 'card' label the client sends is only the target card)
    batchId,
    inserted: insertedNum,
    change: changeAmount,
    type: 'recharge',
    cardId: card ? card._id : undefined,
    cardCode: card ? card.code : (cardCode || undefined),
    metadata: localId ? { localId: String(localId) } : undefined
  })

  // Dispense change if needed
  let changeDispensed = false
  let changeError = null
  if (changeAmount > 0) {
    try {
      const Peripheral = (await import('../models/peripheral.js')).default
      const PeripheralT = withTenant(Peripheral, req)
      const hopper = await PeripheralT.findOne({ type: 'hopper', enabled: true })

      if (hopper) {
        const result = await coinMachine.dispenseChange(hopper._id, changeAmount)
        // dispenseChange resolves with `{success:false}` on a jam rather than throwing.
        changeDispensed = result?.success !== false
        if (!changeDispensed) changeError = result?.error || 'Hopper reported a fault'
      } else {
        changeError = 'No hopper configured'
        console.warn('[pos] No hopper available for change dispensing')
      }
    } catch (e) {
      changeError = e.message
      console.error('[pos] Failed to dispense change:', e.message)
    }
    if (!changeDispensed && coinMachine.running) {
      try { const st2 = coinMachine.client.getState(); coinMachine.client.restoreBalances({ balance: roundMoney((st2.balance || 0) + changeAmount), balanceCard: st2.balanceCard }) } catch { /* the audit/log below still tells the operator */ }
    }
    if (!changeDispensed) {
      // The sale is already recorded, so the shortfall is attributable. Tell the
      // kiosk so it can show "collect your change at the counter" instead of
      // silently keeping the customer's money.
      console.error(`[pos] Change of €${changeAmount.toFixed(2)} owed on sale ${sale._id}: ${changeError}`)
    }
  }

  res.json({ sale, card, change: changeAmount, changeDispensed, changeError })
})

// Card purchase endpoint - handles new card purchases with customer data
/**
 * POST /pos/card/purchase — sell a new loyalty card.
 *
 * The physical lifecycle is: customer pays → dispenser ejects a BLANK card →
 * customer inserts it in the reader → we write their id and balance onto it
 * (`/pos/card/write/:code`) → the card is active.
 *
 * Ordering matters. The card is dispensed BEFORE the sale is recorded, because
 * a dispenser that is jammed or empty must not result in a charge. Previously
 * this route resolved `middleware` from `../index.js`, which exports nothing —
 * so `middleware` was always undefined, `if (dispenser && middleware)` was always
 * false, and NO CARD WAS EVER DISPENSED while the customer was charged in full
 * and told "Card dispensed. Please insert card into reader to activate."
 */
// Staff PIN for the actions below (gift card, machine start/stop). Only WRONG PINs count against the limit
// (5 per 15 min): a legitimate PIN, however many actions, never locks staff out. Answers the request itself when refused.
const staffPinFails = new Map() // kiosk key / shop+address -> { n, since }
/** Tests only: forget the wrong-PIN counters (they are per process, and other tests also use wrong PINs). */
export function _resetPinGuards() {
  staffPinFails.clear()
  _resetLimitKeys()
}
async function requireStaffPin(req, res, perm) {
  const ip = limitKey(req) // per kiosk key (never shared with another shop)
  const rec = staffPinFails.get(ip)
  if (rec && Date.now() - rec.since > 15 * 60_000) staffPinFails.delete(ip)
  if ((staffPinFails.get(ip)?.n || 0) >= 5) { res.status(429).json({ error: 'Too many PIN attempts, please try again later.' }); return false }
  const pinCheck = await checkAdminPin(req, req.body?.pin, perm)
  if (!pinCheck.ok) {
    if (pinCheck.status === 401) { const r = staffPinFails.get(ip) || { n: 0, since: Date.now() }; r.n++; staffPinFails.set(ip, r) }
    res.status(pinCheck.status).json({ error: pinCheck.error, ...(pinCheck.code ? { code: pinCheck.code } : {}) })
    return false
  }
  staffPinFails.delete(ip)
  return true
}

// The admin's Transacções and Auditoria on the kiosk, read only (no refund, no export): PIN or master card with that permission,
// sent in the X-Staff-Pin header.
const staffView = (perm, handler) => async (req, res) => {
  req.body = { pin: String(req.headers['x-staff-pin'] || '') }
  if (!(await requireStaffPin(req, res, perm))) return
  const views = await import('../services/staffViews.js')
  const out = await handler(views, req)
  if (!out) return res.status(404).json({ error: 'Not found' })
  res.json(out)
}
router.get('/staff/transactions', requireKiosk, staffView('transactions', (v, req) => v.listTransactions(req)))
router.get('/staff/audit-log', requireKiosk, staffView('audit', (v, req) => v.listAuditLog(req)))
router.get('/staff/flows', requireKiosk, staffView('audit', (v, req) => v.listFlows(req)))
router.get('/staff/flows/:id', requireKiosk, staffView('audit', (v, req) => v.getFlow(req)))

// POST /pos/hardware/reset-link — staff PIN: a new session with the controller when the machines do not start (it only reconnects).
router.post('/hardware/reset-link', requireKiosk, async (req, res) => {
  if (!(await requireStaffPin(req, res, 'reader'))) return
  try {
    const r = await coinMachine.resetControllerLink('staff')
    res.json(r)
  } catch (e) { res.status(409).json({ error: e.message }) }
})

// GET /pos/central-key/status — is a key waiting for the connection? (no secret in the answer)
router.get('/central-key/status', requireKiosk, async (req, res) => {
  if (!coinMachine.tenantId) return res.json({ pending: false, lastResult: null })
  const { pendingKeyStatus } = await import('../services/centralKey.js')
  const SettingModel = (await import('../models/setting.js')).default
  res.json(await pendingKeyStatus(SettingModel, coinMachine.tenantId))
})

// POST /pos/central-key — change the shop's key to the central server (staff PIN). The key is checked against the server first.
router.post('/central-key', requireKiosk, async (req, res) => {
  if (!(await requireStaffPin(req, res, 'key'))) return
  const { applyCentralKey } = await import('../services/centralKey.js')
  const r = await applyCentralKey(req.body?.key, { serverUrl: req.body?.serverUrl, coin: coinMachine })
  // No connection: keep the key in this shop's database and activate it when the connection returns (the old key keeps working meanwhile).
  if (!r.ok && r.code === 'offline' && coinMachine.tenantId) {
    const { savePendingKey } = await import('../services/centralKey.js')
    const SettingModel = (await import('../models/setting.js')).default
    await savePendingKey(SettingModel, coinMachine.tenantId, req.body?.key)
    return res.json({ ok: true, pending: true, message: 'Sem ligação ao servidor: a chave ficou guardada neste posto e é ativada sozinha quando a ligação voltar.' })
  }
  if (r.ok && coinMachine.tenantId) {
    // a key typed now replaces whatever was waiting
    const SettingModel = (await import('../models/setting.js')).default
    await SettingModel.deleteMany({ tenantId: coinMachine.tenantId, key: { $in: ['sync.pendingKey'] } })
  }
  if (!r.ok) return res.status(r.code === 'offline' || r.code === 'server-error' ? 502 : 400).json({ error: r.message, code: r.code })
  try { const { logAction } = await import('../services/auditLog.js'); logAction(req, 'kiosk.central_key_changed', 'System', null, { by: 'staff PIN (kiosk)' }) } catch { /* the trail must not undo a saved key */ }
  res.json({ ok: true, message: r.warning || 'Chave guardada e ligação ao servidor confirmada.', warning: r.warning })
})

// POST /pos/card/gift — hand a card to a customer for free (staff PIN on every call). Default credit is zero.
router.post('/card/gift', requireKiosk, shopOnly, async (req, res) => {
  if (!(await requireStaffPin(req, res, 'gift'))) return
  try {
    const { issueGiftCard } = await import('../services/giftCard.js')
    const b = req.body || {}
    const r = await issueGiftCard(req, coinMachine, {
      credit: b.credit ?? 0, customerName: b.customerName, customerEmail: b.customerEmail, customerPhone: b.customerPhone,
      customerContribuinte: b.customerContribuinte, by: 'staff PIN (kiosk)',
    })
    res.json({ ...r, message: 'Cartão libertado. Coloque-o no leitor para o activar.' })
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Gift card failed' })
  }
})

// POST /pos/staff/machines/:id/start|end — start (dryers: 1..8 cycles) or release a machine with no payment, from the kiosk,
// behind the staff PIN. Same action as the admin's Iniciar / Parar, and recorded the same way.
for (const kind of ['start', 'end']) {
  router.post(`/staff/machines/:id/${kind}`, requireKiosk, async (req, res) => {
    if (!(await requireStaffPin(req, res, 'machines'))) return
    if (!coinMachine.running) return res.status(409).json({ error: 'Este posto não tem as máquinas ligadas' })
    try {
      const blocks = Math.min(8, Math.max(1, Math.floor(Number(req.body?.blocks)) || 1))
      const who = { by: String(req.body?.pin || '').startsWith('card:') ? 'cartão-mestre no quiosque' : 'PIN do staff no quiosque' }
      const result = kind === 'start' ? await coinMachine.adminStartMachine(req.params.id, blocks, who) : await coinMachine.adminEndMachine(req.params.id, who)
      const { logAction } = await import('../services/auditLog.js')
      logAction(req, `machine.admin_${kind}`, 'Machine', req.params.id, { by: 'staff PIN (kiosk)', ...(kind === 'start' ? { blocks } : {}) })
      if (kind === 'start') await withTenant(Sale, req).create({ machineId: req.params.id, amount: 0, type: 'admin_start', method: 'cash', metadata: { by: 'staff PIN (kiosk)', blocks } }).catch(() => {})
      res.json({ success: true, ...result })
    } catch (e) {
      res.status(400).json({ error: e.message })
    }
  })
}

router.post('/card/purchase', requireKiosk, shopOnly, flowRoute('Pedido de compra de cartão', { type: 'card_purchase_requested', method: 'cash' }), async (req, res) => {
  const { inserted, customerName, customerEmail, customerPhone, customerContribuinte, customerMarketingOptIn, customerPrivacyConsent, batchId, localId } = req.body

  const parsedInserted = parseAmount(inserted)
  if (!parsedInserted.ok) return res.status(400).json({ error: parsedInserted.error })
  let insertedAmount = parsedInserted.value

  try {
    const Card = (await import('../models/card.js')).default
    const CardPurchase = (await import('../models/cardPurchase.js')).default
    const Peripheral = (await import('../models/peripheral.js')).default
    const CardT = withTenant(Card, req)
    const CardPurchaseT = withTenant(CardPurchase, req)
    const PeripheralT = withTenant(Peripheral, req)
    const SettingT = withTenant(Setting, req)
    const SaleT = withTenant(Sale, req)

    // Replay of a retried purchase — never sell a second card for one payment.
    if (localId) {
      const existing = await SaleT.findOne({ 'metadata.localId': String(localId) })
      if (existing) {
        const existingCard = await CardT.findOne({ code: existing.cardCode })
        return res.json({
          success: true, status: 'duplicate', card: existingCard, sale: existing,
          change: existing.change, changeDispensed: true,
          message: 'Insira o cartão no leitor para o activar.',
        })
      }
    }

    // ── Price ──
    const purchasePrice = await SettingT.findOne({ key: 'loyaltyCard.cost' })
    const initialCredit = await SettingT.findOne({ key: 'loyaltyCard.credit' })
    const price = roundMoney(purchasePrice?.value ?? 0)
    const credit = roundMoney(initialCredit?.value ?? 0)

    if (!(price > 0)) {
      return res.status(409).json({ error: 'Card purchase price not configured' })
    }
    // On the shop PC the kiosk's "inserted" figure is not trusted: it came from a button on the screen, so
    // anybody could press 20 and get a card for nothing. The payment is the cash really in the session
    // (what the coin and bill acceptors credited); whatever is above the price comes back as change.
    if (coinMachine.running) {
      const cash = roundMoney(coinMachine.client?.getState?.().balance || 0)
      if (cash + 0.005 < price) {
        return res.status(409).json({ error: `Insufficient cash inserted. Card costs €${price.toFixed(2)}`, price, inserted: cash })
      }
      insertedAmount = cash
    }
    if (insertedAmount + 0.005 < price) {
      return res.status(400).json({ error: `Insufficient payment. Card costs €${price.toFixed(2)}`, price })
    }
    const changeAmount = roundMoney(insertedAmount - price)

    // ── Unique card code. This is the customer's id and is what gets written
    //    onto the physical card. Random rather than sequential so one code does
    //    not reveal another. ──
    let cardCode = ''
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = String(crypto.randomInt(1000000000, 10000000000))
      if (!(await CardT.findOne({ code: candidate }))) { cardCode = candidate; break }
    }
    if (!cardCode) return res.status(500).json({ error: 'Could not allocate a card code' })

    // ── Dispense the blank card FIRST. No card, no charge. ──
    const dispenser = await PeripheralT.findOne({ type: 'card_dispenser', enabled: true })
    if (!dispenser) {
      return res.status(503).json({ error: 'No card dispenser configured — cannot sell a card' })
    }
    try {
      await coinMachine.dispenseNewCard(dispenser._id, credit)
    } catch (err) {
      console.error('[pos] Card dispense failed; customer NOT charged:', err.message)
      return res.status(503).json({
        error: 'The card dispenser did not release a card. You have not been charged.',
        detail: err.message,
      })
    }

    // The moment the customer authorised the processing of their details (GDPR proof), if they did.
    const privacyConsentAt = customerPrivacyConsent ? new Date() : null

    // ── A card is physically out. From here the customer owns it. ──
    const card = await CardT.create({
      code: cardCode,
      balance: credit,
      // Blank until written at the reader — must not be spendable yet.
      status: 'pending_write',
      name: customerName || '',
      email: customerEmail || '',
      phone: customerPhone || '',
      contribuinte: customerContribuinte || '',
      marketingOptIn: Boolean(customerMarketingOptIn),
      privacyConsentAt,
    })

    const sale = await SaleT.create({
      amount: price,
      items: [{ type: 'card_purchase', amount: price, cardCode }],
      method: 'cash',
      batchId,
      inserted: insertedAmount,
      change: changeAmount,
      type: 'card_purchase',
      cardId: card._id,
      cardCode,
      // initialCredit: the part of the price that is balance on the card (prepaid), for the day-close revenue
      metadata: { initialCredit: credit, ...(localId ? { localId: String(localId) } : {}), ...(privacyConsentAt ? { privacyConsentAt } : {}) },
    })

    // The cash inserted for this purchase is spent: take it out of the session. Left in, it was moved
    // onto the new card when the card was removed (a EUR 5 card ended up with EUR 10).
    try {
      const st = coinMachine.client?.client
      if (st) {
        st.balance = roundMoney(Math.max(0, (st.balance || 0) - insertedAmount))
        coinMachine.client.updateCredits()
        coinMachine.client.notifySubscribers()
      }
    } catch (e) { console.error('[pos] could not clear the session cash after the card purchase:', e.message) }

    const cardPurchase = await CardPurchaseT.create({
      cardId: card._id,
      cardCode,
      purchasePrice: price,
      initialCredit: credit,
      paymentMethod: 'cash',
      amountInserted: insertedAmount,
      changeGiven: changeAmount,
      customerName: customerName || '',
      customerEmail: customerEmail || '',
      customerPhone: customerPhone || '',
      customerContribuinte: customerContribuinte || '',
      saleId: sale._id,
      batchId,
      dispenserUsed: true,
      cardWritten: false,
    })

    // ── Change ──
    let changeDispensed = false
    let changeError = null
    if (changeAmount > 0) {
      let owed = changeAmount
      let alerted = false
      try {
        const hopper = await PeripheralT.findOne({ type: 'hopper', enabled: true })
        if (!hopper) throw new Error('No hopper configured')
        const result = await coinMachine.dispenseChange(hopper._id, changeAmount)
        changeDispensed = result?.success !== false
        if (!changeDispensed) {
          changeError = result?.error || 'Hopper reported a fault'
          alerted = true // dispenseChange has already e-mailed the staff
          const paid = Number(result?.dispensed)
          if (!result?.unconfirmed && paid > 0 && paid < changeAmount) owed = roundMoney(changeAmount - paid)
        }
      } catch (e) {
        changeError = e.message
        console.error('[pos] Failed to dispense change on card purchase:', e.message)
      }
      if (!changeDispensed) {
        console.error(`[pos] Change of €${owed.toFixed(2)} owed on card sale ${sale._id}: ${changeError}`)
        // Same as a cash payment for machines: the change the hopper did not pay stays as the customer's credit (the refund tries
        // again, or the operator pays it by hand) and is written down. It used to be lost with only a log line.
        try {
          const st = coinMachine.client?.getState?.()
          if (st && coinMachine.running) coinMachine.client.restoreBalances({ balance: roundMoney(Number(st.balance || 0) + owed), balanceCard: st.balanceCard })
        } catch { /* the audit entry below already tells the operator */ }
        coinMachine.auditSystem?.('cash.change.owed', { batchId, saleId: String(sale._id), amount: owed, error: changeError })?.catch?.(() => {})
        if (!alerted) {
          import('../services/alerts.js')
            .then(({ sendAlertForTenant }) => sendAlertForTenant(req.tenantId, 'Falta de troco: cliente por pagar', `Compra de cartão: ficaram por pagar ${owed.toFixed(2)} € de troco (${changeError}). O valor ficou como crédito no quiosque.`))
            .catch(() => {})
        }
      }
    }

    res.json({
      success: true,
      card,
      cardPurchase,
      sale,
      change: changeAmount,
      changeDispensed,
      changeError,
      nextStep: 'write',
      message: 'Insira o cartão no leitor para o activar.',
    })
  } catch (e) {
    console.error('Card purchase error:', e)
    res.status(500).json({ error: e.message || 'Card purchase failed' })
  }
})

// Get card balance + recent transaction history (kiosk)
router.get('/cards/:code/history', cardLookupLimiter, requireKiosk, async (req, res) => {
  const code = req.params.code
  const Card = (await import('../models/card.js')).default
  const CardT = withTenant(Card, req)
  const card = await CardT.findOne({ code }).lean()
  if (!card) return res.status(404).json({ error: 'Card not found' })

  const SaleT = withTenant(Sale, req)
  const sales = await SaleT.find({ cardCode: code }).sort({ createdAt: -1 }).limit(30).lean()
  const transactions = sales.map((s) => ({
    id: String(s._id),
    ts: s.createdAt,
    type: s.type || 'payment',
    // a gift card moved no money: what it shows is the free credit it came with
    amount: s.type === 'gift_card' ? Math.abs(Number(s.metadata?.giftCredit || 0)) : (s.type === 'payment' ? -Math.abs(s.amount) : Math.abs(s.amount)),
    // what was bought, so the kiosk can say "Secar 8" instead of a bare "payment"
    name: (Array.isArray(s.items) ? s.items[0]?.name : s.items?.name) || null,
    machineType: (Array.isArray(s.items) ? s.items[0]?.type : s.items?.type) || null,
    method: s.method || null,
  }))

  res.json({ card, transactions })
})

// The holder edits their own data on the kiosk. Only while THAT card is in the reader (they hold it), kiosk key required.
router.post('/cards/:code/profile', cardLookupLimiter, requireKiosk, async (req, res) => {
  const code = String(req.params.code)
  const st = coinMachine.client?.getState?.() || {}
  if (!(st.hasCard && String(st.cardNumber) === code)) return res.status(409).json({ error: 'Insira o cartão no leitor para editar os dados', code: 'card-not-in-reader' })
  const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n)
  const name = cut(req.body?.name, 80), email = cut(req.body?.email, 120), phone = cut(req.body?.phone, 30), contribuinte = cut(req.body?.contribuinte, 20)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Email inválido', code: 'bad-email' })
  const hasData = Boolean(name || email || phone || contribuinte)
  const Card = (await import('../models/card.js')).default
  const CardT = withTenant(Card, req)
  const card = await CardT.findOne({ code })
  if (!card) return res.status(404).json({ error: 'Card not found' })
  // Personal data needs the holder's authorisation (GDPR): ticked now, or given before.
  if (hasData && !req.body?.privacyConsent && !card.privacyConsentAt) return res.status(400).json({ error: 'Consentimento em falta', code: 'consent-required' })
  const set = { name, email, phone, contribuinte, marketingOptIn: hasData && Boolean(req.body?.marketingOptIn), profileEditedAt: new Date() }
  if (!hasData) set.privacyConsentAt = null
  else if (req.body?.privacyConsent && !card.privacyConsentAt) set.privacyConsentAt = new Date()
  const updated = await CardT.findOneAndUpdate({ code }, { $set: set }, { new: true }).lean()
  res.json({ success: true, card: updated })
})

// Mark card as written after RFID write
router.post('/card/mark-written/:code', requireKiosk, shopOnly, async (req, res) => {
  const code = req.params.code
  
  try {
    const CardPurchase = (await import('../models/cardPurchase.js')).default
    const CardPurchaseT = withTenant(CardPurchase, req)

    const purchase = await CardPurchaseT.findOneAndUpdate(
      { cardCode: code, cardWritten: false },
      { cardWritten: true },
      { new: true }
    )
    
    if (!purchase) {
      return res.status(404).json({ error: 'Card purchase not found or already written' })
    }
    
    res.json({ success: true, purchase })
  } catch (e) {
    console.error('Mark card written error:', e)
    res.status(500).json({ error: e.message })
  }
})

/**
 * POST /pos/card/write/:code — personalise a blank card at the reader.
 *
 * This is the second half of a card purchase: the dispenser ejects a BLANK card,
 * the customer inserts it here, and we write their id (the card code) and balance
 * onto it. Only then does the card become spendable.
 *
 * Previously this resolved `middleware` from `../index.js`, which exports nothing,
 * so the guard `if (!rfidReader || !middleware)` returned 503 every single time —
 * a purchased card could never be activated and stayed blank forever.
 */
router.post('/card/write/:code', requireKiosk, shopOnly, async (req, res) => {
  const code = req.params.code

  try {
    const Card = (await import('../models/card.js')).default
    const Peripheral = (await import('../models/peripheral.js')).default
    const CardT = withTenant(Card, req)
    const PeripheralT = withTenant(Peripheral, req)

    // The purchase may have been re-keyed to the chip's own id: the kiosk still holds the id it was given.
    const card = (await CardT.findOne({ code })) || (await CardT.findOne({ 'metadata.previousCode': code }))
    if (!card) return res.status(404).json({ error: 'Card not found' })
    if (card.status === 'blocked') return res.status(409).json({ error: 'Card is blocked' })

    const rfidReader = await PeripheralT.findOne({ type: 'rfid_reader', enabled: true })
    if (!rfidReader) return res.status(503).json({ error: 'No RFID reader configured' })

    // Already written (the shop writes a purchased card as soon as the blank card is read): nothing to do.
    if (card.status === 'active') return res.json({ success: true, card, message: 'Cartão activado.' })

    // The write needs the blank card to be AT the reader (so the card takes its own id).
    if (!coinMachine.currentBlank) {
      return res.status(409).json({
        error: 'Present the new card at the reader first',
        retryable: true,
        message: 'Coloque o cartão novo no leitor e tente outra vez.',
      })
    }
    const written = await coinMachine.activatePendingCard(coinMachine.currentBlank)
    if (!written) throw new Error('The card could not be written')

    res.json({ success: true, card: written, message: 'Cartão activado.' })
  } catch (e) {
    console.error('Card write error:', e)
    // The card stays `pending_write` so the customer can retry at the reader
    // rather than losing the card they just paid for.
    res.status(502).json({
      error: e.message || 'Failed to write the card',
      retryable: true,
      message: 'Não foi possível gravar o cartão. Tente novamente ou contacte o balcão.',
    })
  }
})

// Read card data from RFID reader
/**
 * POST /pos/alert — a kiosk pushes a hardware-fault notice up while it has
 * connectivity, for the operator's own email alert (hopper empty, RFID
 * reader disconnected, etc.). Best-effort by design: if `alerts.email`
 * isn't configured, this just no-ops rather than erroring the kiosk's
 * hardware-event handling.
 */
router.post('/alert', requireKiosk, async (req, res) => {
  const subject = String(req.body?.subject || '').slice(0, 200)
  const message = String(req.body?.message || '').slice(0, 2000)
  if (!subject) return res.status(400).json({ error: 'subject is required' })
  await sendAlert(req, subject, message, 'kiosk.alert')
  res.json({ success: true })
})

// What the customer typed after paying: NIF and/or e-mail for the invoice; done = the prompt closed.
router.post('/invoice-details', requireKiosk, async (req, res) => {
  const { saveRequest } = await import('../services/invoicing.js')
  const { batchId, nif, email, done } = req.body || {}
  let saved
  try { saved = await saveRequest(req.tenantId, { batchId, nif, email, done }) } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); throw e }
  const modelEvents = (await import('../services/modelEvents.js')).default
  modelEvents.emit('invoice:request', { tenantId: req.tenantId, ...saved })
  res.json({ success: true })
})

/**
 * With invoicing on, the invoice e-mailed by the provider replaces this (see /invoice-details).
 * POST /pos/receipt — email a plain purchase confirmation for a sale batch.
 *
 * Deliberately NOT a fiscal document (no ATCUD, no QR code, no AT/SAF-T
 * registration) — a certified invoicing setup is a separate business/legal
 * decision, not something to fake here. This is just what it already looks
 * like: a confirmation of what was paid, sent to whoever asks for one.
 */
router.post('/receipt', requireKiosk, async (req, res) => {
  const batchId = String(req.body?.batchId || '').trim()
  const email = String(req.body?.email || '').trim()
  if (!batchId) return res.status(400).json({ error: 'batchId is required' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'A valid email is required' })

  const SaleT = withTenant(Sale, req)
  const sales = await SaleT.find({ batchId }).populate('machineId', 'name').lean()
  if (!sales.length) return res.status(404).json({ error: 'No sale found for this batch' })

  const total = sales.reduce((s, sale) => s + (sale.amount || 0), 0)
  const lines = sales.map((s) => {
    const label = s.type === 'recharge' ? 'Recarga de cartão' : (s.machineId?.name || 'Máquina')
    return `${label} — €${roundMoney(s.amount).toFixed(2)}`
  })
  const text = [
    'Recibo de compra', '',
    ...lines, '',
    `Total: €${roundMoney(total).toFixed(2)}`,
    `Data: ${new Date(sales[0].createdAt).toLocaleString('pt-PT')}`, '',
    'Obrigado pela sua visita!',
  ].join('\n')

  const K = await import('../services/emailKit.js')
  const when = new Date(sales[0].createdAt).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  const rows = sales.map((s) => [s.type === 'recharge' ? 'Recarga de cartão' : (s.machineId?.name || 'Máquina'), K.eur(roundMoney(s.amount))])
  const bodyHtml = `
    <div style="font-size:13px;color:#64748b;margin-bottom:16px;">${escapeHtml(when)}</div>
    ${K.boxRow([K.kpi({ label: 'Total pago', value: roundMoney(total).toFixed(2).replace('.', ','), tone: 'teal', width: '100%' })], 0)}
    <div style="margin-top:20px;">${K.kv(rows)}</div>
    <p style="margin:24px 0 0;text-align:center;color:#64748b;">Obrigado pela sua visita!</p>
  `

  await sendMail({
    tenantId: req.tenantId,
    to: email,
    subject: 'O seu recibo',
    text,
    html: renderEmailHtml({ title: 'O seu recibo', preheader: `Total: €${roundMoney(total).toFixed(2)}`, bodyHtml, brand: await getEmailBrand(req.tenantId) }),
  })
  res.json({ success: true })
})

router.get('/card/read', requireKiosk, async (req, res) => {
  try {
    const Peripheral = (await import('../models/peripheral.js')).default
    const PeripheralT = withTenant(Peripheral, req)
    const rfidReader = await PeripheralT.findOne({ type: 'rfid_reader', enabled: true })
    
    if (!rfidReader) {
      return res.status(503).json({ error: 'RFID reader not available' })
    }

    // Read card data
    const result = await coinMachine.middleware.readCardData(rfidReader._id)

    if (result.success) {
      res.json({ success: true, cardData: result.cardData })
    } else {
      throw new Error('Failed to read card data')
    }
  } catch (e) {
    console.error('Card read error:', e)
    res.status(500).json({ error: e.message || 'Failed to read card' })
  }
})

// Public: lookup card by code (kiosk will use this to show balance)
router.get('/cards/:code', cardLookupLimiter, requireKiosk, async (req, res) => {
  const code = req.params.code
  const Card = (await import('../models/card.js')).default
  const CardT = withTenant(Card, req)
  const c = await CardT.findOne({ code }).lean()
  if (!c) return res.status(404).json({ error: 'Card not found' })
  res.json(c)
})

// Public: what the "My card" window needs from the server's own rules — the minimum top-up and how much
// cheaper the card is than cash per machine type. Nothing sensitive; same exposure as /prices/lookup.
router.get('/card-info', async (req, res) => {
  try {
    const SettingT = withTenant(Setting, req)
    const PriceT = withTenant(Price, req)
    const minRow = await SettingT.findOne({ key: 'loyaltyCard.minRecharge' }).lean()
    const prices = await PriceT.find({}).lean()
    const saving = { wash: 0, dry: 0 }
    for (const p of prices) {
      if (p.type !== 'wash' && p.type !== 'dry') continue
      const diff = Math.round((Number(p.cashPrice || 0) - Number(p.cardPrice || 0)) * 100) / 100
      if (diff > saving[p.type]) saving[p.type] = diff // the most the card saves for that kind of machine
    }
    res.json({ minRecharge: Math.max(0, Number(minRow?.value) || 0), saving })
  } catch (e) {
    res.status(500).json({ error: e.message || 'Could not load card info' })
  }
})

// Public: what kind of kiosk this shop is (no resolved shop, or one from before types: laundry)
router.get('/kiosk-info', (req, res) => {
  res.json({ type: req.tenant?.type || DEFAULT_KIOSK_TYPE })
})

// Public: lightweight settings lookup for branding and card purchase keys (no auth)
router.get('/settings/:key', async (req, res) => {
  const key = String(req.params.key || '')
  // The shop's phone (the "Telefone" of Dados do negócio) for the kiosk's "call the shop" messages. Only the phone leaves the landing content.
  if (key === 'shop.contact') {
    const row = await withTenant(Setting, req).findOne({ key: 'landingPage.content' }).lean()
    return res.json({ key, value: { phone: String(row?.value?.brand?.phone || '').slice(0, 40) } })
  }
  // Allow branding, cardPurchase, loyaltyCard, the kiosk-lock toggle and the
  // homepage banner slides to be read publicly. None of these leak anything
  // sensitive — knowing whether the maintenance-lock feature is turned on
  // isn't meaningful information, and the kiosk needs all of this before a
  // customer session even authenticates as anything (the banner carousel is
  // the very first thing rendered on the homepage).
  if (!key.startsWith('branding.') && !key.startsWith('cardPurchase.') && !key.startsWith('loyaltyCard.') && !key.startsWith('wifi.') && !key.startsWith('legal.') && key !== 'payments.mbway.enabled' && key !== 'kioskLockEnabled' && key !== 'kioskPinVisible' && key !== 'staffPinEnabled' && key !== 'kioskIdleResetSeconds' && key !== 'banners' && key !== 'bannersTranslations') {
    return res.status(404).json({ error: 'Not found' })
  }
  const SettingT = withTenant(Setting, req)
  const s = await SettingT.findOne({ key }).lean()
  // A key on the allowlist above that simply has no row yet is a normal,
  // successful "not configured" answer — not a 404. Every caller already
  // reads `.value` off the response, so `{key, value: null}` is a drop-in
  // replacement; it just stops looking like a failed request in devtools.
  // Only the key and the value: no database ids (tenantId, _id) go to the public.
  res.json(s ? { key: s.key, value: s.value } : { key, value: null })
})

// Spending using card: deduct amount from card balance and create Sale
router.post('/cards/:code/spend', requireKiosk, shopOnly, async (req, res) => {
  const code = req.params.code
  const { machineId, amount, items, method, batchId } = req.body
  if (!code) return res.status(400).json({ error: 'Missing parameters' })
  if (method && String(method) !== 'card') return res.status(400).json({ error: 'Card spending must use method "card"' })

  // Without this a negative amount *credits* the card: `balance - Number(-50)`.
  const parsed = parseAmount(amount)
  if (!parsed.ok) return res.status(400).json({ error: parsed.error })
  const price = parsed.value

  const Card = (await import('../models/card.js')).default
  const CardT = withTenant(Card, req)
  let card = await CardT.findOne({ code })
  if (!card) return res.status(404).json({ error: 'Card not found' })
  if (cardNotInReader(code)) return res.status(409).json({ error: 'Insira o cartão no leitor', code: 'card-not-in-reader' })

  // Check the machine is free *before* debiting — otherwise a 409 leaves the
  // customer charged for a wash that never starts.
  const MachineT = withTenant(Machine, req)
  if (machineId) {
    const m = await MachineT.findById(machineId)
    if (!m) return res.status(404).json({ error: 'Machine not found' })
    if (m.status === 'working') return res.status(409).json({ error: 'Machine already in use' })
    if (m.outOfService || m.status === 'offline' || m.status === 'fault') return res.status(409).json({ error: 'Machine out of service' })
  }

  if (card.status === 'pending_write') {
    return res.status(409).json({ error: 'Card is not activated yet — insert it in the reader first', status: card.status })
  }
  if (card.status === 'blocked') return res.status(409).json({ error: 'Card is blocked' })

  // A machine's price comes from the Price table (per block for dryers), not from the number the
  // kiosk sent: this terminal is public.
  let blocks = 1
  let chargePrice = price
  if (machineId) {
    const m = await MachineT.findById(machineId)
    blocks = coinMachine.blocksFor(m, Array.isArray(items) ? items[0] : items)
    const row = await withTenant(Price, req).findOne({ type: m.type || 'wash', weight: m.weight })
    if (row) {
      const unit = promoIsActive(row) && row.promoCardPrice != null ? row.promoCardPrice : row.cardPrice
      if (unit > 0) chargePrice = roundMoney(unit * blocks)
    }
  }

  // The card pays first (one atomic update that also checks the balance): the machine used to start before the balance was
  // looked at, so a card without enough money got the wash for free. If the machine then does not start the money goes back.
  const debited = await debitCard(CardT, { _id: card._id }, chargePrice)
  if (!debited) return res.status(400).json({ error: 'Insufficient balance', balance: card.balance })
  card = debited

  if (machineId) {
    try {
      await coinMachine.startPaidMachine(machineId, blocks)
    } catch (e) {
      console.error('[pos] machine did not start:', e.message)
      await creditCard(CardT, { _id: card._id }, chargePrice)
      return res.status(502).json({ error: 'A máquina não arrancou. Nada foi cobrado.', detail: e.message })
    }
  }

  const SaleT = withTenant(Sale, req)
  const sale = await SaleT.create({ machineId, amount: chargePrice, items, method: 'card', batchId, type: 'payment', cardId: card._id, cardCode: card.code })

  // Update machine state if relevant
  if (machineId) {
    await MachineT.findByIdAndUpdate(machineId, { $inc: { cycle: 1 }, $set: { status: 'working', statusText: 'Ocupado' } })
    const updated = await MachineT.findById(machineId)
    try { await broadcastMachine(updated) } catch (e) { console.error('[pos] broadcastMachine error', e) }
    return res.json({ sale, machine: updated, card })
  }

  res.json({ sale, card })
})

export default router
