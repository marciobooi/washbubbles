/** Mirrors backend/src/services/permissions.js, for what the screens show. The server is what enforces it. */
export const PERMISSION_GROUPS = [
  ['Geral', [['overview', 'Visão geral e análises']]],
  ['Máquinas', [['operations', 'Operações (iniciar / libertar)'], ['machines.view', 'Ver máquinas'], ['machines.edit', 'Editar máquinas'], ['maintenance', 'Manutenção']]],
  ['Caixa e vendas', [['cash.view', 'Ver fecho de dia'], ['cash.manage', 'Fazer caixa e hopper'], ['transactions.view', 'Ver transacções'], ['transactions.refund', 'Reembolsar'], ['cards.view', 'Ver cartões'], ['cards.edit', 'Editar cartões']]],
  ['Gestão', [['prices', 'Preços'], ['coupons', 'Cupões e campanhas'], ['website', 'Website'], ['settings', 'Definições'], ['staff', 'PIN e cartões-mestre (dá acesso total no quiosque)'], ['users', 'Utilizadores'], ['audit', 'Auditoria']]],
]

export const PRESETS = {
  STAFF: ['overview', 'machines.view', 'transactions.view', 'cards.view', 'cash.view'],
  TECHNICIAN: ['machines.view', 'maintenance'],
  OPERATOR: ['operations', 'cash.view', 'cash.manage'],
  CUSTOM: [],
}

// Dashboard pages in the order a user is sent to the first one they may open.
const PAGES = [['operations', 'operations'], ['overview', 'overview'], ['machines', 'machines.view'], ['maintenance', 'maintenance'], ['day-close', 'cash.view'],
  ['transactions', 'transactions.view'], ['cards', 'cards.view'], ['prices', 'prices'], ['coupons', 'coupons'], ['website', 'website'], ['settings', 'settings'], ['settings', 'staff'], ['users', 'users'], ['audit-log', 'audit']]

export const homePath = (can) => `/admin/${PAGES.find(([, p]) => can(p))?.[0] || 'profile'}`

export const CARD_PERMISSIONS = [['cash', 'Caixa e hopper'], ['machines', 'Iniciar / libertar máquinas'], ['gift', 'Cartão de oferta'], ['key', 'Chave do servidor'], ['reader', 'Reiniciar ligação'], ['maintenance', 'Bloquear ecrã'], ['transactions', 'Ver transacções'], ['audit', 'Auditoria']]
export const CARD_ROLES = { ADMIN: ['Tudo', null], OPERATOR: ['Operador', ['cash', 'machines', 'audit']], TECHNICIAN: ['Técnico', ['machines', 'reader', 'maintenance', 'audit']], CUSTOM: ['Personalizado', []] }
