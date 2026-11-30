// The kinds of business a shop's kiosk can serve. To add one, add a line here (the admin form reads this list).
export const KIOSK_TYPES = [
  { value: 'laundry', label: 'Lavandaria' },
  { value: 'hair_dresser', label: 'Cabeleireiro' },
  { value: 'restaurant', label: 'Restaurante' },
  { value: 'snack_bar', label: 'Snack-bar' },
]
export const DEFAULT_KIOSK_TYPE = 'laundry'
export const KIOSK_TYPE_VALUES = KIOSK_TYPES.map((t) => t.value)

/** Missing or empty means the default; anything not in the list is null (reject it). */
export function parseKioskType(input) {
  if (input === undefined || input === null || input === '') return DEFAULT_KIOSK_TYPE
  return KIOSK_TYPE_VALUES.includes(input) ? input : null
}
