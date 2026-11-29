import type { ApiUser } from './api'

export function getUserDestination(user: Pick<ApiUser, 'role' | 'profileCompleted'>): string {
  if (user.role === 'admin') return '/admin'

  if (!user.profileCompleted) {
    return user.role === 'producer' ? '/register/supplier' : '/register/cafe'
  }

  return user.role === 'producer' ? '/supplier/dashboard' : '/business/home-page-cafes'
}
