import { ProtectedRoute } from '../../client/src/components/auth/ProtectedRoute'
import { AdminLayout } from '../../client/src/pages/admin/AdminLayout'

export default function AdminLayoutRoute() {
  return (
    <ProtectedRoute roles={['admin']}>
      <AdminLayout />
    </ProtectedRoute>
  )
}
