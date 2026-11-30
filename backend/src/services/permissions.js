/** What each dashboard user may see and do. ADMIN/SUPERADMIN: everything. Others: their own list, or the role's preset. */
export const PERMISSIONS = ['overview', 'operations', 'machines.view', 'machines.edit', 'maintenance', 'cash.view', 'cash.manage',
  'transactions.view', 'transactions.refund', 'cards.view', 'cards.edit', 'prices', 'coupons', 'website', 'settings', 'staff', 'users', 'audit']

export const PRESETS = {
  STAFF: ['overview', 'machines.view', 'transactions.view', 'cards.view', 'cash.view'],
  TECHNICIAN: ['machines.view', 'maintenance'],
  OPERATOR: ['operations', 'cash.view', 'cash.manage'],
  CUSTOM: [],
}

export const isFullAdmin = (user) => user?.role === 'ADMIN' || user?.role === 'SUPERADMIN'

export function effectivePermissions(user) {
  if (isFullAdmin(user)) return [...PERMISSIONS]
  if (!user || user.role === 'KIOSK' || user.role === 'USER') return []
  const own = user.permissions
  return Array.isArray(own) ? PERMISSIONS.filter((p) => own.includes(p)) : [...(PRESETS[user.role] || [])]
}

export const hasPerm = (user, ...anyOf) => {
  const mine = effectivePermissions(user)
  return anyOf.some((p) => mine.includes(p))
}
