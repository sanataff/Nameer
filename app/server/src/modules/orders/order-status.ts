import { ApiError } from '../../lib/ApiError.js'
import type { OrderStatus } from '../../models/Order.js'

export const orderStatusTransitions = {
  placed: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing'],
  rejected: [],
  preparing: ['ready'],
  ready: ['completed'],
  completed: [],
  cancelled: [],
} as const satisfies Record<OrderStatus, readonly OrderStatus[]>

export function assertOrderStatusTransition(current: OrderStatus, next: OrderStatus): void {
  const allowedTransitions: readonly OrderStatus[] = orderStatusTransitions[current]

  if (!allowedTransitions || !allowedTransitions.includes(next)) {
    throw ApiError.conflict(`Cannot transition an order from "${current}" to "${next}"`, 'INVALID_ORDER_TRANSITION')
  }
}
