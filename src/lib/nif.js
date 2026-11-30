// Same rule as backend/src/utils/nif.js.
/** Portuguese NIF: 9 digits, the last one is the mod-11 check digit. */
export function isValidNif(value) {
  const s = String(value || '').trim()
  if (!/^[1235689]\d{8}$/.test(s)) return false
  const sum = [...s.slice(0, 8)].reduce((t, d, i) => t + Number(d) * (9 - i), 0)
  const check = 11 - (sum % 11)
  return Number(s[8]) === (check >= 10 ? 0 : check)
}
