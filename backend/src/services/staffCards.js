/**
 * Master cards: cards the admin chose (Definições > Quiosque, PIN e cartões) that open the staff area on the kiosk with no PIN, just
 * by being put in the reader. The reader is on the shop PC, so the card id never travels from a client: the shop PC recognises the card
 * and gives THAT kiosk screen a short-lived token, which stands in for the PIN (`card:<token>`) on every staff action.
 * Setting `staffCards`: { enabled: boolean, cards: [{ code, label, role?, permissions? }] }.
 */
import crypto from 'crypto'
import Setting from '../models/setting.js'

export const STAFF_CARD_TOKEN_MS = 15 * 60_000
const MAX_CARDS = 10
const tokens = new Map() // token -> { tenantId, until, permissions }
// What a master card may do on the kiosk. A card with no list does everything (the cards saved before this existed).
export const CARD_PERMISSIONS = ['cash', 'machines', 'gift', 'key', 'reader', 'maintenance']

/** What the admin may save: at most 10 cards, each a code and a label, no repeats. */
export function cleanStaffCards(v) {
  const cards = []
  const seen = new Set()
  for (const c of Array.isArray(v?.cards) ? v.cards : []) {
    const code = String(c?.code ?? '').trim().slice(0, 64)
    if (!code || seen.has(code)) continue
    seen.add(code)
    const role = String(c?.role ?? '').trim().slice(0, 20)
    const permissions = Array.isArray(c?.permissions) ? CARD_PERMISSIONS.filter((p) => c.permissions.includes(p)) : null
    cards.push({ code, label: String(c?.label ?? '').trim().slice(0, 40), ...(role ? { role } : {}), ...(permissions ? { permissions } : {}) })
    if (cards.length >= MAX_CARDS) break
  }
  return { enabled: v?.enabled === true, cards }
}

/** The master card with this id at the reader, or null (also null while the feature is off). */
export async function staffCardFor(tenantId, cardNumber) {
  if (!tenantId || cardNumber == null || cardNumber === '') return null
  const row = await Setting.findOne({ tenantId, key: 'staffCards' }).lean()
  const cfg = cleanStaffCards(row?.value)
  if (!cfg.enabled) return null
  return cfg.cards.find((c) => c.code === String(cardNumber)) || null
}

export function issueStaffToken(tenantId, permissions = CARD_PERMISSIONS) {
  const now = Date.now()
  for (const [t, v] of tokens) if (v.until < now) tokens.delete(t)
  const token = crypto.randomBytes(24).toString('hex')
  tokens.set(token, { tenantId: String(tenantId), until: now + STAFF_CARD_TOKEN_MS, permissions: [...permissions] })
  return token
}

/** The permissions of a live `card:<token>` of this shop, or null. */
export function checkStaffToken(tenantId, pin) {
  if (typeof pin !== 'string' || !pin.startsWith('card:')) return null
  const v = tokens.get(pin.slice(5))
  return v && v.tenantId === String(tenantId) && v.until >= Date.now() ? { permissions: v.permissions } : null
}

export function _resetStaffTokens() { tokens.clear() }
