import { ProtectedRoute } from '../../client/src/components/auth/ProtectedRoute'
import CartLayout from '../../client/src/pages/bussiness/shoppingCart/CartLayout'

const CAFE_ROLES = ['cafe'] as const

export default function BusinessRouteLayout() {
  return (
    <ProtectedRoute roles={CAFE_ROLES}>
      <CartLayout />
    </ProtectedRoute>
  )
}
