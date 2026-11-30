import React from 'react'
import { useAuth } from '../context/AuthContext'
import { Navigate } from 'react-router-dom'
import Loading from './ui/loading'
import { homePath } from '@/lib/permissions'

const DASHBOARD_ROLES = ['ADMIN', 'SUPERADMIN', 'STAFF', 'TECHNICIAN', 'OPERATOR', 'CUSTOM']

// `perm` is the permission a page needs (admins have all); `roles` restricts by role instead. The server's requirePerm is
// the real enforcement, this is just so nobody lands on a page that would not work.
export default function RequireAdmin({ children, perm, roles = DASHBOARD_ROLES }) {
  const { role, token, permissions, can, isFullAdmin } = useAuth()

  // Signed in, but the role or the permissions are not known yet.
  if (token && (!role || (!isFullAdmin && DASHBOARD_ROLES.includes(role) && !permissions))) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="small" />
      </div>
    )
  }

  if (!roles.includes(role)) return <Navigate to="/admin/login" replace />
  if (perm && !can(...[].concat(perm))) return <Navigate to={homePath(can)} replace />

  return children
}
