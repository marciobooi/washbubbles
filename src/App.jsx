import { Link, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import React from 'react'
import { useTranslation, Trans } from 'react-i18next'
import Pos from './pages/Pos'
import api from './services/api'
import * as localApi from './services/local-api'
import { Home, CreditCard, ShieldCheck } from 'lucide-react'
import { connect, subscribe } from '@/services/websocket'
import Machines from './pages/Machines'
import MachineDetail from './pages/MachineDetail'
import AdminLogin from './pages/admin/Login/AdminLogin'
import { CartProvider, useCart } from './context/CartContext'
import { PaymentProvider, usePayment } from './context/PaymentContext'
import CartModal from './components/CartModal'
import WifiQrModal from './components/WifiQrModal'
import ReceiptPrompt from './components/ReceiptPrompt'
import { ToastProvider, toast } from './components/ui/Toast'
import HelpTutorial from './components/HelpTutorial'
import LanguageSwitcher from './components/LanguageSwitcher'
import PinRenewHost from './components/PinRenewHost'
import ConnectionBadge from './components/ConnectionBadge'
import { isKioskScreen } from './lib/kioskContext'
import { holdIdle, idleExpired, touchIdle } from './lib/kioskIdle'
import DevCardPreview from './pages/DevCardPreview'
import Loading from './components/ui/loading'
import DevCartPreview from './pages/DevCartPreview'
import TenantSelector from './components/TenantSelector'
import { useTenant } from './context/TenantContext'
import Modal from './components/ui/Modal'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminUsers from './pages/admin/Users/AdminUsers'
import AdminMachines from './pages/admin/Machines/AdminMachines'
import AdminTransactions from './pages/admin/Transactions/AdminTransactions'
import AdminOperations from './pages/admin/Operations/AdminOperations'
import AdminOverview from './pages/admin/Overview/AdminOverview'
import AdminSettings from './pages/admin/Settings/AdminSettings'
import AdminProfile from './pages/admin/Profile/AdminProfile'
import AdminInterfaces from './pages/admin/Interfaces/AdminInterfaces'
import AdminPeripherals from './pages/admin/Peripherals/AdminPeripherals'
import AdminPrices from './pages/admin/Prices/AdminPrices'
import AdminCards from './pages/admin/Cards/AdminCards'
import AdminDayClose from './pages/admin/DayClose/AdminDayClose'
import AdminAuditLog from './pages/admin/AuditLog/AdminAuditLog'
import AdminMaintenance from './pages/admin/Maintenance/AdminMaintenance'
import AdminCoupons from './pages/admin/Coupons/AdminCoupons'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import RequireAdmin from './components/RequireAdmin'

import { BrandingProvider } from './context/BrandingContext'
import { KioskLockProvider } from './context/KioskLockContext'
import StaffMenu from './components/StaffMenu'
import { homePath } from '@/lib/permissions'
import KioskLockOverlay from './components/KioskLockOverlay'
import ShutdownOverlay from './components/ShutdownOverlay'
import { TenantProvider } from './context/TenantContext'
import { useAuth } from './context/AuthContext'
import AdminTenants from './pages/admin/Tenants/AdminTenants'

// Set only for the public/cloud site build (docker-compose's frontend
// service). Local kiosk builds (electron, or the shop PC single-process
// install) leave this unset and keep landing on /pos as before.
const isPublicSite = import.meta.env.VITE_PUBLIC_SITE === 'true'

/**
 * A checkout id that is stable for a given cart, so a retried payment attempt is
 * recognisable as a replay rather than a new purchase.
 *
 * Cart item ids are already unique and stable for the life of the cart (see
 * CartContext), so hashing them identifies "this exact cart" without a clock or
 * a random suffix. Changing the cart — adding, removing, or editing a line —
 * legitimately produces a new id and therefore a genuinely new transaction.
 */
function checkoutBatchId(items) {
  const key = items.map((i) => `${i.id}:${i.price ?? i.amount ?? 0}`).sort().join('|')
  let hash = 0
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0
  }
  return `batch-${Math.abs(hash).toString(36)}`
}

// The server answers in English ('Insufficient balance', ...): say it in the customer's language.
function friendlyPayError(err, raw, tr) {
  const s = String(raw || '')
  const bal = err?.body?.balance
  if (/insufficient balance/i.test(s)) return Number.isFinite(Number(bal)) ? tr('payNoBalanceAmt', { balance: `${Number(bal).toFixed(2)}€` }) : tr('payNoBalance')
  if (/insufficient (cash|payment|credits)/i.test(s)) return tr('payNoCash')
  if (err?.body?.code === 'card-not-in-reader') return tr('payCardNotInReader')
  if (/card not found/i.test(s)) return tr('payCardUnknown')
  return s
}

// The first dashboard page this user may open.
function AdminHome() {
  const { can } = useAuth()
  return <Navigate to={homePath(can)} replace />
}

export default function App() {
  return (
    <BrandingProvider>
      <TenantProvider>
        <PaymentProvider>
        <CartProvider>
          <ToastProvider>
            <KioskLockProvider>
              <AppInner />
            </KioskLockProvider>
          </ToastProvider>
        </CartProvider>
        </PaymentProvider>
      </TenantProvider>
    </BrandingProvider>
  )
}

// "devolução em 1:45": ticks once a second, only while there is credit waiting to be paid back.
function RefundCountdown({ at }) {
  const { t } = useTranslation('cart')
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!at) return undefined
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [at])
  if (!at) return null
  const s = Math.max(0, Math.ceil((at - now) / 1000))
  return <span className="ml-2 text-sm font-medium text-white/90">· {t('refundIn', { time: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` })}</span>
}

function AppInner() {
  const { cart, clearCart, credit, resetCredit, refundAt } = useCart()
  const { t } = useTranslation('cart')
  const tr = (key, opts) => t(key, opts)
  const { processPayment } = usePayment()
  const cartCount = cart.length
  // What the basket is worth in cash (the card price is lower; the payment window shows both options)
  const cartTotalLabel = `${cart.reduce((s, i) => s + Number(i.cashPrice ?? i.price ?? 0) * (i.type === 'dry' ? Number(i.quantity) || 1 : 1), 0).toFixed(2).replace('.', ',')} €`
  const [cartOpen, setCartOpen] = React.useState(false)
  const [helpOpen, setHelpOpen] = React.useState(false)
  // Staff mode on the kiosk (PIN accepted): the header shows an Admin badge so everyone can see it is on.
  const [staffMode, setStaffMode] = React.useState(false)
  React.useEffect(() => {
    const on = (e) => setStaffMode(Boolean(e.detail?.active))
    window.addEventListener('kiosk:staff-mode', on)
    return () => window.removeEventListener('kiosk:staff-mode', on)
  }, [])
  // Screens (machine list) can ask for the same tutorial the ? button opens
  React.useEffect(() => {
    const open = () => setHelpOpen(true)
    window.addEventListener('kiosk:open-help', open)
    return () => window.removeEventListener('kiosk:open-help', open)
  }, [])
  // Is a card in the reader? Shown in the header, so the customer always knows (the reader 'bounces' removed/inserted: 3 s of calm).
  const [cardIn, setCardIn] = React.useState(null)
  React.useEffect(() => {
    if (!isKioskScreen()) return undefined // admin / public site: no kiosk calls (they only answer 401)
    let timer
    let alive = true
    const electronKey = typeof window !== 'undefined' && window.electronAPI?.kioskKey ? window.electronAPI.kioskKey() : null
    const key = electronKey || localStorage.getItem('kiosk_api_key') || import.meta.env.VITE_KIOSK_API_KEY
    api.request('/middleware/client', { method: 'GET', headers: key ? { Authorization: `ApiKey ${key}` } : undefined, skipAuth: true, expect: 'json' })
      .then((s) => { if (alive && s?.hasCard && s?.cardNumber) setCardIn(String(s.cardNumber)) })
      .catch(() => {})
    connect()
    const unsub = subscribe((m) => {
      if (!m || typeof m !== 'object') return
      if (m.type === 'rfid:card_detected' && m.payload?.cardCode) { clearTimeout(timer); setCardIn(String(m.payload.cardCode)) }
      if (m.type === 'rfid:card_removed') { clearTimeout(timer); timer = setTimeout(() => setCardIn(null), 3000) }
    })
    return () => { alive = false; clearTimeout(timer); unsub() }
  }, [])
  const openMyCard = () => {
    if (location.pathname !== '/pos') { navigate('/pos'); setTimeout(() => window.dispatchEvent(new CustomEvent('kiosk:open-card')), 250) }
    else window.dispatchEvent(new CustomEvent('kiosk:open-card'))
  }
  const [wifiVoucher, setWifiVoucher] = React.useState(null)
  const [receiptBatchId, setReceiptBatchId] = React.useState(null)
  const [shopPhone, setShopPhone] = React.useState('')
  React.useEffect(() => {
    let alive = true
    api.getPublicSetting('shop.contact').then((s) => { if (alive && s?.value?.phone) setShopPhone(String(s.value.phone)) }).catch(() => {})
    return () => { alive = false }
  }, [])
  const [receiptItems, setReceiptItems] = React.useState(null)
  // While the customer is typing the email (or a send/print is running) the receipt popup must stay: no countdown.
  const [receiptHold, setReceiptHold] = React.useState(false)
  // The email of the customer's card (if one is in the reader): it comes pre-filled on the receipt popup.
  const [receiptEmail, setReceiptEmail] = React.useState('')
  // Whether this sale is invoiced (then the popup asks for the NIF). Kept with its batch: never applied to another sale.
  const [receiptHint, setReceiptHint] = React.useState(null)
  React.useEffect(() => {
    setReceiptEmail('') // never carry an e-mail from one sale to the next
    if (!receiptBatchId) return undefined // only a sale the server knows can say which card paid it
    let alive = true
    const electronKey = typeof window !== 'undefined' && window.electronAPI?.kioskKey ? window.electronAPI.kioskKey() : null
    const key = electronKey || localStorage.getItem('kiosk_api_key') || import.meta.env.VITE_KIOSK_API_KEY
    api.request(`/pos/receipt-hint/${encodeURIComponent(receiptBatchId)}`, { method: 'GET', headers: key ? { Authorization: `ApiKey ${key}` } : undefined, skipAuth: true, expect: 'json' })
      .then((r) => {
        if (!alive) return
        setReceiptHint({ batchId: receiptBatchId, invoicing: !!r?.invoicing })
        const e = String(r?.email || '').trim()
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) setReceiptEmail(e)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [receiptBatchId, receiptItems])
  // Auto-dismiss so a previous customer's "want a receipt?" card doesn't sit
  // in the corner through the next customer's whole visit.
  React.useEffect(() => {
    if (!receiptBatchId && !receiptItems) return
    const t = setTimeout(() => { setReceiptBatchId(null); setReceiptItems(null); setReceiptHold(false) }, receiptHold ? 180000 : 30000)
    return () => clearTimeout(t)
  }, [receiptBatchId, receiptItems, receiptHold])
  // Count of externally-dispatched modal opens (e.g., CardModal in `Pos`)
  const [externalModalCount, setExternalModalCount] = React.useState(0)

  // Branding (companyName / logo) pulled from settings
  const [branding, setBranding] = React.useState({ companyName: null, logo: null })

  // Tenant and auth hooks must be called at top-level
  const { tenantId, tenants } = useTenant()
  const { token } = useAuth()
  const tenant = React.useMemo(() => (tenants || []).find(t => t._id === tenantId) || null, [tenants, tenantId])

  React.useEffect(() => {
    const onExternalOpen = () => setExternalModalCount((c) => c + 1)
    const onExternalClose = () => setExternalModalCount((c) => Math.max(0, c - 1))
    window.addEventListener('modal-open', onExternalOpen)
    window.addEventListener('modal-close', onExternalClose)

    // Load branding only after a tenant is selected or after login
    async function loadBrandingConditional() {
    try {
      if (!token && !tenantId) return // do not load branding on public login page

      let nameResp = null
      let logoResp = null
      if (tenantId) {
        nameResp = await api.getSetting('branding.companyName').catch(() => null)
        logoResp = await api.getSetting('branding.logo').catch(() => null)
      } else {
        // If logged in but no tenant selected, fall back to public settings
        nameResp = await api.getPublicSetting('branding.companyName').catch(() => null)
        logoResp = await api.getPublicSetting('branding.logo').catch(() => null)
      }

      const companyName = nameResp && nameResp.value ? String(nameResp.value) : null
      setBranding({ companyName, logo: logoResp && logoResp.value ? String(logoResp.value) : null })
      if (companyName) {
        try { document.title = companyName } catch { /* document.title is cosmetic; a sandboxed frame can refuse it */ }
      }
      try { window.dispatchEvent(new CustomEvent('branding:update', { detail: { company: companyName, logo: logoResp && logoResp.value ? String(logoResp.value) : null }})) } catch { /* document.title is cosmetic; a sandboxed frame can refuse it */ }
    } catch (e) {
      console.debug('Failed to load branding', e)
    }
  }

  loadBrandingConditional()

    const onBrandEvent = (e) => {
      const d = e && e.detail ? e.detail : {}
      setBranding({ companyName: d.company || null, logo: d.logo || null })
      if (d.company) try { document.title = d.company } catch { /* document.title is cosmetic; a sandboxed frame can refuse it */ }
    }
    window.addEventListener('branding:update', onBrandEvent)

    return () => {
      window.removeEventListener('modal-open', onExternalOpen)
      window.removeEventListener('modal-close', onExternalClose)
      window.removeEventListener('branding:update', onBrandEvent)
    }
  }, [])

  const anyModalOpen = externalModalCount > 0 || cartOpen || helpOpen
  const location = useLocation()
  const navigate = useNavigate()
  // After a purchase the customer is done: back to the home screen (the receipt prompt and toasts live above the routes).
  const goHome = () => { if (/^\/pos\/./.test(window.location.pathname)) navigate('/pos') }
  // Show compact Home button when any modal is open or when viewing machines (e.g. /pos/machines)
  const showHome = anyModalOpen || location.pathname.startsWith('/pos/machines')

  // Idle reset: a cart or window left behind is cleared for the next customer (see lib/kioskIdle).
  const idleSeconds = React.useRef(0)
  const idleReset = React.useRef(() => {})
  idleReset.current = () => {
    if (credit > 0) return // cash in the machine: the shop's refund timer owns that
    if (!/^\/(pos(\/.*)?)?$/.test(window.location.pathname)) return // never on the admin pages
    clearCart()
    setCartOpen(false)
    setHelpOpen(false)
    window.dispatchEvent(new CustomEvent('kiosk:idle-reset'))
    goHome()
  }
  React.useEffect(() => {
    if (!isKioskScreen()) return undefined
    let alive = true
    const load = () => api.getPublicSetting('kioskIdleResetSeconds').then((r) => { if (alive) idleSeconds.current = Number(r?.value) || 0 }).catch(() => {})
    load()
    const reload = setInterval(load, 60000) // a change in the admin applies without touching the kiosk
    const tick = setInterval(() => { if (idleExpired(idleSeconds.current)) idleReset.current() }, 1000)
    const events = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'input', 'scroll']
    events.forEach((e) => window.addEventListener(e, touchIdle, true))
    const unsub = subscribe((m) => { if (m?.type === 'rfid:card_detected' || m?.type === 'rfid:card_removed' || m?.type === 'peripheral:credit') touchIdle() })
    return () => { alive = false; clearInterval(reload); clearInterval(tick); events.forEach((e) => window.removeEventListener(e, touchIdle, true)); unsub() }
  }, [])

  // Machine start notification state
  const [machineNotice, setMachineNotice] = React.useState({ open: false, names: [] })
  const noticeTimer = React.useRef(null)

  function closeMachineNotice() {
    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current)
      noticeTimer.current = null
    }
    setMachineNotice({ open: false, names: [] })
  }

  function showMachineNotice(names = []) {
    if (!Array.isArray(names) || names.length === 0) return
    // normalize names
    const uniq = Array.from(new Set(names.filter(Boolean)))
    setMachineNotice({ open: true, names: uniq })
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => {
      setMachineNotice({ open: false, names: [] })
      noticeTimer.current = null
    }, 20000)
  }

  React.useEffect(() => {
    const onEvent = (e) => {
      const names = (e && e.detail && e.detail.names) || []
      showMachineNotice(names)
    }
    window.addEventListener('machine-notice', onEvent)
    return () => window.removeEventListener('machine-notice', onEvent)
  }, [])

  

  // Close the cart modal automatically when the cart becomes empty
  React.useEffect(() => {
    if (cartCount === 0) setCartOpen(false)
  }, [cartCount])

  // Listen for open-cart events emitted by CartContext.openCart
  React.useEffect(() => {
    const onOpen = () => setCartOpen(true)
    window.addEventListener('open-cart', onOpen)
    return () => window.removeEventListener('open-cart', onOpen)
  }, [])

  /**
   * Best-effort: a wash/dry purchase earns a guest-WiFi voucher when the
   * feature is turned on (Admin > Definições > WiFi). Never lets a voucher
   * problem look like the purchase itself failed — the money already moved
   * by the time this runs, so any failure here is silently swallowed.
   *
   * Tries the LOCAL engine first (straight to the UniFi controller over the
   * shop's LAN, no cloud backend involved) — this is what makes the voucher
   * actually available when the kiosk's own internet is down, which is
   * exactly when a customer wants it most. Falls back to the remote API only
   * when the local engine reports this batch wasn't settled locally at all
   * (it went through the network gateway instead) — any other local failure
   * (feature off, controller unreachable) is the real answer and isn't
   * retried against the cloud.
   */
  async function tryShowWifiVoucher(machineItems, batchId, kioskKey) {
    if (!machineItems.some((i) => i.type === 'wash' || i.type === 'dry')) return
    if (localApi.isElectron) {
      try {
        const voucher = await localApi.issueWifiVoucher(batchId)
        if (voucher?.code) setWifiVoucher(voucher)
        return
      } catch (e) {
        if (e?.message !== 'No matching machine purchase for this batch') {
          console.warn('[WiFi] Local voucher not issued', e)
          return
        }
        // Not a local sale — it was settled through the network gateway. Fall through.
      }
    }
    try {
      const voucher = await api.wifiVoucher(batchId, { apiKey: kioskKey })
      if (voucher?.code) setWifiVoucher(voucher)
    } catch (e) {
      console.warn('[WiFi] Voucher not issued', e)
    }
  }

  // MB WAY: the shop has seen the payment and the machines are already running; what is left is what follows any purchase.
  function handleMbwayPaid(res, items, batchId) {
    const electronKey = typeof window !== 'undefined' && window.electronAPI?.kioskKey ? window.electronAPI.kioskKey() : null
    const kioskKey = electronKey || localStorage.getItem('kiosk_api_key') || import.meta.env.VITE_KIOSK_API_KEY
    // A card recharge: nothing starts, the card is topped up; back to the home screen with the new balance.
    if (res?.kind === 'recharge') {
      toast({ title: tr('mbwayRecharged', { balance: `${Number(res?.card?.balance ?? 0).toFixed(2).replace('.', ',')}€` }), variant: 'success' })
      setReceiptBatchId(batchId)
      setReceiptItems(items)
      clearCart()
      setCartOpen(false)
      goHome()
      return
    }
    toast({ title: tr('mbwayPaid'), variant: 'success' })
    try { const names = items.map((i) => i.name).filter(Boolean); if (names.length) showMachineNotice(names) } catch { /* cosmetic */ }
    tryShowWifiVoucher(items, batchId, kioskKey)
    setReceiptBatchId(batchId)
    setReceiptItems(items)
    clearCart()
    setCartOpen(false)
    goHome()
  }

  async function handlePay(items, opts = { useFidelity: false }) {
    const release = holdIdle() // a payment under way is never cut by the idle reset
    try {
      const method = opts && opts.method === 'cash' ? 'cash' : 'card'
      const electronKey = typeof window !== 'undefined' && window.electronAPI?.kioskKey ? window.electronAPI.kioskKey() : null
      const kioskKey = electronKey || localStorage.getItem('kiosk_api_key') || import.meta.env.VITE_KIOSK_API_KEY

      // Batch id groups these related sales. It is derived from the cart's own
      // stable per-item ids rather than the clock, so a retry after a partial
      // failure (a 409 on one busy machine) reuses the SAME batch. Combined with
      // the per-item `localId` below, the server recognises the replay and does
      // not credit the recharges a second time — which is what happened every
      // time a customer tapped "pay" again after an error.
      const batchId = checkoutBatchId(items)

      if (method === 'cash') {
        // Offline-first path: a single machine, no card recharges bundled in, and
        // the kiosk's own local engine already holds enough real cash credit for
        // it (physically inserted through the embedded hardware agent) — settle
        // it entirely against the local session, no network round trip at all.
        // Anything the local engine doesn't cover (bundled recharges, several
        // machines, or simply not enough local credit yet — e.g. a site with no
        // physical coin acceptor wired up) falls straight through to the
        // existing network path below, exactly as before.
        const machineItems = items.filter(i => !(i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge'))))
        const hasRecharge = machineItems.length !== items.length
        // A coupon can only be validated and redeemed server-side (see
        // services/coupons.js) — the local/offline engine has no idea a
        // coupon exists, so a cart carrying one must always go over the
        // network, never settle silently at full price through a fast path.
        if (localApi.isElectron && !opts.couponCode && !hasRecharge && machineItems.length === 1) {
          const only = machineItems[0]
          const price = Number(only.price || only.amount || 0)
          try {
            const session = await localApi.getSession()
            if (session && session.credits >= price) {
              await localApi.processSale(only._id || only.id, price, 'cash', null, batchId, null)
              toast({ title: tr('paidCash'), variant: 'success' })
              try { if (only.name) showMachineNotice([only.name]) } catch { /* the notice is cosmetic; the payment already succeeded */ }
              tryShowWifiVoucher([only], batchId, kioskKey)
              setReceiptItems([only])
              resetCredit()
              clearCart()
              setCartOpen(false)
              goHome()
              return
            }
          } catch (e) {
            const msg = friendlyPayError(e, e?.message, tr) || tr('payErrorCash')
            toast({ title: tr('payFailed'), description: msg, variant: 'destructive' })
            return
          }
        }

        // Offline-first, multi-item: several machines and/or recharges in
        // this same cart. Same idea as above, one step broader — settles the
        // whole batch locally when the session already holds enough credit.
        if (localApi.isElectron && !opts.couponCode && (hasRecharge || machineItems.length > 1)) {
          const total = items.reduce((s, i) => s + Number(i.price || i.amount || 0), 0)
          try {
            const session = await localApi.getSession()
            if (session && session.credits >= total) {
              await localApi.processCart(items, 'cash', null, batchId)
              toast({ title: tr('paidCash'), variant: 'success' })
              try { if (machineItems.length) showMachineNotice(machineItems.map(i => i.name).filter(Boolean)) } catch { /* the notice is cosmetic; the payment already succeeded */ }
              tryShowWifiVoucher(machineItems, batchId, kioskKey)
              setReceiptItems(items)
              resetCredit()
              clearCart()
              setCartOpen(false)
              goHome()
              return
            }
          } catch (e) {
            const msg = friendlyPayError(e, e?.message, tr) || tr('payErrorCash')
            toast({ title: tr('payFailed'), description: msg, variant: 'destructive' })
            return
          }
        }

        // Validate cash via CashGateway (server-side gateway will persist sales atomically)
        const res = await processPayment(items, { method: 'cash', inserted: opts.inserted, batchId, couponCode: opts.couponCode })
        if (!res.success) {
          // Forward meaningful errors to the user
          const noCard = res.error?.status === 404 && /card/i.test(String(res.error?.body?.error || res.error?.message || ''))
          const msg = noCard ? tr('insertCardToRecharge') : friendlyPayError(res.error, res.error?.message || (res.error && res.error.body && res.error.body.error), tr) || tr('payErrorCash')
          toast({ title: noCard ? msg : tr('payFailed'), description: noCard ? undefined : msg, variant: noCard ? 'warning' : 'destructive' })
          return
        }

        // Success: server already created sales and updated machines.
        // The sale is recorded either way, but if the hopper could not pay the
        // change out we must say so rather than let the customer walk away short.
        if (res.anomaly) {
          // Paid, but a machine did not start: nothing is paid back by the system; the customer talks to the shop.
          toast({ title: tr('paidNotStarted'), description: tr(shopPhone ? 'paidNotStartedHintPhone' : 'paidNotStartedHint', { machines: (res.failed || []).map((f) => f.machine).join(', '), phone: shopPhone }), variant: 'destructive' })
        } else if (res.change > 0 && res.changeDispensed === false) {
          toast({
            title: tr('changeNotDelivered'),
            description: tr('changeNotDeliveredHint', { amount: `${Number(res.change).toFixed(2)}€` }),
            variant: 'destructive',
          })
        } else {
          toast({ title: tr('paidCash'), variant: 'success' })
        }
        // Show machine notification for machines purchased (if any)
        try {
          const failedNames = new Set((res.failed || []).map((f) => f.machine))
          const machineNames = items.filter(i => !(i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge')))).map(i => i.name).filter(Boolean).filter((n) => !failedNames.has(n))
          if (machineNames.length) showMachineNotice(machineNames)
        } catch { /* the notice is cosmetic; the payment already succeeded */ }
        tryShowWifiVoucher(items.filter(i => !(i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge')))), batchId, kioskKey)
        setReceiptBatchId(batchId)
        setReceiptItems(items)
        resetCredit()
        clearCart()
        setCartOpen(false)
        goHome()
        return
      }

      // Card flow. A recharge is never paid with a card (the server refuses it too): only cash puts money on a card.
      if (items.some((i) => i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge')))) {
        toast({ title: tr('payRechargeCashOnly'), variant: 'warning' })
        return
      }
      // If a cardCode is provided, use CardGateway to charge machines and post recharges server-side first
      const cardCode = opts.cardCode || null

      // Offline-first: a single machine, no recharges bundled into this same
      // batch, and the local mirror of this specific card already holds
      // enough balance — settle it entirely against the local engine, no
      // network call at all. Anything the local engine doesn't cover (bundled
      // recharges, several machines, an unknown/not-yet-synced card, or not
      // enough local balance) falls straight through to the existing network
      // path below, unchanged.
      if (localApi.isElectron && cardCode && !opts.couponCode) {
        const rechargeItems = items.filter(i => (i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge'))))
        const machineItemsOnly = items.filter(i => !(i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge'))))
        if (rechargeItems.length === 0 && machineItemsOnly.length === 1) {
          const only = machineItemsOnly[0]
          const price = Number(only.price || only.amount || 0)
          try {
            const card = await localApi.getCard(cardCode)
            if (card && card.status === 'active' && Number(card.balance || 0) >= price) {
              await localApi.processSale(only._id || only.id, price, 'card', cardCode, batchId, null)
              try { if (only.name) showMachineNotice([only.name]) } catch { /* the notice is cosmetic; the payment already succeeded */ }
              tryShowWifiVoucher(machineItemsOnly, batchId, kioskKey)
              setReceiptItems(machineItemsOnly)
              toast({ title: tr('paidCard'), variant: 'success' })
              clearCart()
              setCartOpen(false)
              goHome()
              return
            }
          } catch (e) {
            const msg = friendlyPayError(e, e?.message, tr) || tr('payErrorCard')
            toast({ title: tr('payErrorCard'), description: msg, variant: 'destructive' })
            return
          }
        }

        // Offline-first, multi-item: several machines and/or recharges onto
        // this same card in one batch — same idea as above, one step broader.
        if (rechargeItems.length > 0 || machineItemsOnly.length > 1) {
          const machineTotal = machineItemsOnly.reduce((s, i) => s + Number(i.price || i.amount || 0), 0)
          const rechargeTotal = rechargeItems.reduce((s, i) => s + Number(i.price || i.amount || 0), 0)
          try {
            const card = await localApi.getCard(cardCode)
            if (card && card.status === 'active' && Number(card.balance || 0) + rechargeTotal >= machineTotal) {
              await localApi.processCart(items, 'card', cardCode, batchId)
              try { if (machineItemsOnly.length) showMachineNotice(machineItemsOnly.map(i => i.name).filter(Boolean)) } catch { /* the notice is cosmetic; the payment already succeeded */ }
              tryShowWifiVoucher(machineItemsOnly, batchId, kioskKey)
              setReceiptItems(items)
              toast({ title: tr('paidCard'), variant: 'success' })
              clearCart()
              setCartOpen(false)
              goHome()
              return
            }
          } catch (e) {
            const msg = friendlyPayError(e, e?.message, tr) || tr('payErrorCard')
            toast({ title: tr('payErrorCard'), description: msg, variant: 'destructive' })
            return
          }
        }
      }

      // first persist recharges (if any) — recharges are always card-based
      try {
        for (const it of items.filter(i => (i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge'))))) {
          const json = { amount: Number(it.amount), items: it, method: 'card', inserted: Number(it.amount), batchId, cardCode, localId: `${batchId}:${it.id}` }
          await api.request('/pos/recharge', { method: 'POST', json, headers: kioskKey ? { Authorization: `ApiKey ${kioskKey}` } : undefined, skipAuth: true, expect: 'json' })
        }

        const machineItems = items.filter(i => !(i.type === 'Recarga de Cartão' || (i.id && String(i.id).startsWith('recharge'))))

        if (cardCode && machineItems.length) {
          // Charge via CardGateway (calls /pos/cards/:code/spend per item)
          const res = await processPayment(machineItems, { method: 'card', cardCode, batchId, kioskKey, couponCode: opts.couponCode })
          if (!res.success) {
            const status = res.error?.status || res.error?.response?.status
            const msg = friendlyPayError(res.error, res.error?.message || (res.error && res.error.body && res.error.body.error) || res.error || 'Erro desconhecido', tr)
            if (status === 409 && res.error?.body?.code !== 'card-not-in-reader') {
              toast({ title: tr('machineBusy'), description: String(msg), variant: 'destructive' })
            } else {
              toast({ title: tr('payErrorCard'), description: String(msg), variant: 'destructive' })
            }
            return
          }

          // Show machine notification for machines purchased (if any)
          try {
            const machineNames = machineItems.map(i => i.name).filter(Boolean)
            if (machineNames.length) showMachineNotice(machineNames)
          } catch { /* the notice is cosmetic; the payment already succeeded */ }
          tryShowWifiVoucher(machineItems, batchId, kioskKey)
          setReceiptBatchId(batchId)
          setReceiptItems(machineItems)

          if (res.anomaly) toast({ title: tr('paidNotStarted'), description: tr(shopPhone ? 'paidNotStartedHintPhone' : 'paidNotStartedHint', { machines: (res.failed || []).map((f) => f.machine).join(', '), phone: shopPhone }), variant: 'destructive' })
          else toast({ title: tr('paidCard'), variant: 'success' })
          clearCart()
          setCartOpen(false)
          goHome()
          return
        }

        // No card: nothing can be charged, so nothing is reported as paid (this used to book a "paid" sale without starting the machine).
        toast({ title: tr('payErrorCard'), variant: 'destructive' })
      } catch (e) {
        console.warn('Failed to persist card transactions', e)
        const status = e?.status || e?.response?.status || (e?.body && e.body.status)
        const bodyError = (e && e.body && e.body.error) || e?.message || e
        if (status === 409 || String(bodyError).toLowerCase().includes('already in use')) {
          toast({ title: tr('machineBusy'), description: String(bodyError), variant: 'destructive' })
        } else {
          toast({ title: tr('persistError'), variant: 'destructive' })
        }
      }
    } catch (e) {
      toast({ title: tr('payError'), variant: 'destructive' })
      console.error(e)
    } finally {
      release()
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-linear-to-br from-primary-50 via-primary-100 to-primary-200">
      {!location.pathname.startsWith('/admin') && (
        <header className="w-full bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-sm sticky top-0 z-30 px-10 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-4 focus:outline-none" title="Home">
              {branding.logo ? (
                <div className="w-16 h-16 rounded-2xl bg-white border border-emerald-100 shadow-md flex items-center justify-center overflow-hidden">
                  <img src={branding.logo} alt={branding.companyName || 'Company'} className="w-full h-full object-contain p-1" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-md flex items-center justify-center">
                  <Home className="h-9 w-9" />
                </div>
              )}
              <span className="text-4xl font-black tracking-tight text-slate-800">{branding.companyName || 'Washstore'}</span>
            </Link>
            <div className="flex items-center gap-4">
              {showHome && (
                <Link to="/pos" className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl border border-slate-200 shadow-sm active:scale-95" title="Home">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-9 w-9 text-slate-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.75L12 3l9 6.75V20a1 1 0 0 1-1 1h-5.5a1 1 0 0 1-1-1V14a1 1 0 0 0-1-1H10a1 1 0 0 0-1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9.75z" />
                  </svg>
                  <span className="sr-only">Home</span>
                </Link>
              )}

              {credit > 0 && location.pathname.startsWith('/pos') && (
                <span
                  className="inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-5 h-16 text-2xl font-bold text-white shadow"
                  title={t('creditTitle')}
                  aria-live="polite"
                >
                  {t('creditBadge', { amount: `${credit.toFixed(2)}€` })}
                  <RefundCountdown at={refundAt} />
                </span>
              )}

              {cardIn && location.pathname.startsWith('/pos') && (
                <button type="button" aria-label={tr('cardInReaderAria')} title={tr('cardInReaderAria')} onClick={openMyCard} className="relative inline-flex items-center gap-3 h-16 px-5 bg-emerald-50 rounded-2xl border border-emerald-300 active:scale-95 focus:outline-none">
                  <span className="relative">
                    <CreditCard className="h-9 w-9 text-emerald-700" strokeWidth={1.8} />
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </span>
                  <span className="text-2xl font-bold text-slate-800 tabular-nums">•••{cardIn.slice(-4)}</span>
                </button>
              )}

              {cartCount > 0 && (
                <button aria-label={tr('ariaCart')} className="relative inline-flex items-center gap-3 h-16 px-5 bg-emerald-50 rounded-2xl border border-emerald-200 active:scale-95 focus:outline-none" onClick={() => setCartOpen(true)}>
                  <span className="relative">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-9 w-9 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <span className="absolute -top-3 -right-3 bg-rose-500 text-white font-bold text-sm min-w-6 h-6 px-1 rounded-full flex items-center justify-center ring-2 ring-white">{cartCount}</span>
                  </span>
                  <span className="text-2xl font-bold text-slate-800">{cartTotalLabel}</span>
                </button>
              )}
              {location.pathname.startsWith('/admin') && <TenantSelector className="mr-2" />}
              {location.pathname.startsWith('/admin') && tenant && (
                <div className="text-sm text-primary-700 mr-2">{tenant.name}</div>
              )}
              {location.pathname.startsWith('/pos') && staffMode && (
                <span className="inline-flex items-center gap-2 rounded-2xl bg-slate-800 px-4 h-12 text-xl font-bold text-white shadow" role="status" title="Modo admin (PIN)">
                  <ShieldCheck className="h-6 w-6" aria-hidden />
                  Admin
                </span>
              )}
              {location.pathname.startsWith('/pos') && <ConnectionBadge />}
              {location.pathname.startsWith('/pos') && <LanguageSwitcher />}

              <button aria-label={tr('ariaHelp')} className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl border border-slate-200 shadow-sm active:scale-95 focus:outline-none" onClick={() => setHelpOpen(true)} title={tr('ariaHelp')}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-9 w-9 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="sr-only">{tr('ariaHelp')}</span>
              </button>
            </div>
          </div>
        </header>
      )}

      <main className="">
        <Routes>
          {/* The kiosk sale UI only ships in local kiosk builds (electron, or
              the shop PC's single-process install). The public/cloud site
              (VITE_PUBLIC_SITE=true) is admin-only — it has no hardware to
              sell against, so these routes bounce to the admin login. */}
          {import.meta.env.DEV && <Route path="/dev/cart" element={<DevCartPreview />} />}
          {import.meta.env.DEV && <Route path="/dev/card" element={<DevCardPreview />} />}
          {import.meta.env.DEV && <Route path="/dev/loading" element={<div className="p-6"><Loading /></div>} />}
          <Route path="/pos" element={isPublicSite ? <Navigate to="/admin/login" replace /> : <Pos />} />
          <Route path="/pos/machines" element={isPublicSite ? <Navigate to="/admin/login" replace /> : <Machines />} />
          <Route path="/pos/machines/:id" element={isPublicSite ? <Navigate to="/admin/login" replace /> : <MachineDetail />} />

          {/* Admin login (public) */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Protected admin area. Widened to every dashboard role — STAFF and
              TECHNICIAN (Round 14) need to enter the shell too; individual
              admin-only pages below re-wrap themselves more tightly. The
              backend's requireAdmin/requireStaffRead/requireTechnician guards
              are the real enforcement — this is just so the wrong role lands
              on an explicit "not allowed" redirect instead of a broken page. */}
          <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>}>
            <Route index element={<AdminHome />} />
            {/* Backwards-compat: support legacy /admin/dashboard URLs */}
            <Route path="dashboard" element={<AdminHome />} />
            <Route path="overview" element={<RequireAdmin perm="overview"><AdminOverview /></RequireAdmin>} />
            <Route path="users" element={<RequireAdmin perm="users"><AdminUsers /></RequireAdmin>} />
            <Route path="tenants" element={<RequireAdmin roles={['SUPERADMIN']}><AdminTenants /></RequireAdmin>} />
            <Route path="machines" element={<RequireAdmin perm="machines.view"><AdminMachines /></RequireAdmin>} />
            <Route path="maintenance" element={<RequireAdmin perm="maintenance"><AdminMaintenance /></RequireAdmin>} />
            <Route path="interfaces" element={<RequireAdmin perm="settings"><AdminInterfaces /></RequireAdmin>} />
            <Route path="peripherals" element={<RequireAdmin perm="settings"><AdminPeripherals /></RequireAdmin>} />
            <Route path="prices" element={<RequireAdmin perm="prices"><AdminPrices /></RequireAdmin>} />
            <Route path="coupons" element={<RequireAdmin perm="coupons"><AdminCoupons /></RequireAdmin>} />
            <Route path="cards" element={<RequireAdmin perm="cards.view"><AdminCards /></RequireAdmin>} />
            <Route path="transactions" element={<RequireAdmin perm="transactions.view"><AdminTransactions /></RequireAdmin>} />
            <Route path="day-close" element={<RequireAdmin perm="cash.view"><AdminDayClose /></RequireAdmin>} />
            <Route path="operations" element={<RequireAdmin perm="operations"><AdminOperations /></RequireAdmin>} />
            <Route path="settings" element={<RequireAdmin perm={['settings', 'staff']}><AdminSettings key="system" scope="system" /></RequireAdmin>} />
            <Route path="campaigns" element={<Navigate to="/admin/coupons" replace />} />
            <Route path="website" element={<RequireAdmin perm="website"><AdminSettings key="website" scope="website" /></RequireAdmin>} />
            <Route path="audit-log" element={<RequireAdmin perm="audit"><AdminAuditLog /></RequireAdmin>} />
            <Route path="profile" element={<AdminProfile />} />
          </Route>
          <Route path="/" element={<Navigate to={isPublicSite ? '/admin/login' : '/pos'} replace />} />
        </Routes>
      </main>

      <CartModal open={cartOpen} onClose={() => setCartOpen(false)} onPay={handlePay} onMbwayPaid={handleMbwayPaid} />
      <WifiQrModal open={Boolean(wifiVoucher)} onClose={() => setWifiVoucher(null)} voucher={wifiVoucher} />
      {/* keyed per sale: the popup is always mounted, and its typed/pre-filled e-mail used to survive into the NEXT customer's sale */}
      <ReceiptPrompt
        key={receiptBatchId || (receiptItems ? 'local-sale' : 'none')}
        items={receiptItems}
        batchId={receiptBatchId}
        kioskKey={(typeof window !== 'undefined' && window.electronAPI?.kioskKey ? window.electronAPI.kioskKey() : null) || localStorage.getItem('kiosk_api_key') || import.meta.env.VITE_KIOSK_API_KEY}
        onHold={setReceiptHold}
        defaultEmail={receiptEmail}
        invoicing={receiptHint?.batchId === receiptBatchId && !!receiptHint?.invoicing}
        onClose={() => { setReceiptBatchId(null); setReceiptItems(null); setReceiptHold(false) }}
      />
      <HelpTutorial run={helpOpen} onClose={() => setHelpOpen(false)} />

      <Modal titleRow open={machineNotice.open} onClose={closeMachineNotice} title={machineNotice.names.length === 1 ? tr('noticeTitleOne', { name: machineNotice.names[0] }) : tr('noticeTitleMany')}>
        <div className="p-4">
          {machineNotice.names.length === 1 ? (
            <div className="space-y-3">
              <p className="text-lg font-semibold">{tr('noticeGoOne')} <span className="font-bold">{machineNotice.names[0]}</span></p>
              <p><Trans ns="cart" i18nKey="noticeTextOne" components={{ strong: <strong /> }} /></p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-lg font-semibold">{tr('noticeGoMany')} <span className="font-bold">{machineNotice.names.join(', ')}</span></p>
              <p><Trans ns="cart" i18nKey="noticeTextMany" components={{ strong: <strong /> }} /></p>
            </div>
          )}
          <div className="mt-4 text-right">
            <button onClick={closeMachineNotice} className="px-4 py-2 bg-neutral-100 rounded-md hover:bg-neutral-200">{tr('closeBtn')}</button>
          </div>
        </div>
      </Modal>

      {/* Staff-only kiosk actions (day-close, maintenance lock) — not on the
          admin dashboard, which has its own equivalent pages/auth. */}
      {!location.pathname.startsWith('/admin') && <StaffMenu />}
      {!location.pathname.startsWith('/admin') && <KioskLockOverlay />}
      {!location.pathname.startsWith('/admin') && <PinRenewHost />}
      {!location.pathname.startsWith('/admin') && <ShutdownOverlay />}
    </div>
  )
}
