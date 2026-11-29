import { Outlet } from 'react-router'
import { ProtectedRoute } from '../../client/src/components/auth/ProtectedRoute'

const PRODUCER_ROLES = ['producer'] as const

export default function SupplierRouteLayout() {
  return (
    <ProtectedRoute roles={PRODUCER_ROLES}>
      <Outlet />
    </ProtectedRoute>
  )
}
