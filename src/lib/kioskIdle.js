// Customer walks away: after N seconds with no touch the kiosk empties the cart, closes the windows and goes home.
// N comes from the setting `kioskIdleResetSeconds` (Admin > Definições > Staff); 0 or missing = off.
// Anything that must never be cut (payment under way, card being written, staff area) holds the countdown.
import { useEffect } from 'react'

const holds = new Set()
let last = Date.now()

export const touchIdle = () => { last = Date.now() }

/** Stop the countdown until the returned function is called; it then starts again from zero. */
export function holdIdle() {
  const token = {}
  holds.add(token)
  return () => { if (holds.delete(token)) touchIdle() }
}

export function useIdleHold(active) {
  useEffect(() => (active ? holdIdle() : undefined), [active])
}

export function idleExpired(seconds, now = Date.now()) {
  if (!(seconds > 0)) return false
  if (holds.size) { last = now; return false }
  if (now - last < seconds * 1000) return false
  last = now
  return true
}
