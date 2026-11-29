import { useAuth } from '@clerk/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { getUserDestination } from '@/lib/auth-routing'
import { ApiRequestError, useApi, type ApiRole, type ApiUser } from '@/lib/api'

export type ProtectedRouteProps = {
  children: ReactNode
  roles?: ReadonlyArray<ApiRole>
}

type GuardState =
  | { status: 'checking' }
  | { status: 'allowed'; userId: string }
  | { status: 'error'; userId: string; message: string }

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { isLoaded, isSignedIn, userId } = useAuth()
  const api = useApi()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [guard, setGuard] = useState<GuardState>({ status: 'checking' })

  useEffect(() => {
    if (!isLoaded) return

    if (!isSignedIn || !userId) {
      navigate('/login', { replace: true })
      return
    }

    const authenticatedUserId = userId
    let cancelled = false

    async function checkAccess() {
      try {
        const { user } = await api<{ user: ApiUser }>('/auth/me')
        if (cancelled) return

        if (
          (roles?.length && !roles.includes(user.role)) ||
          (user.role !== 'admin' && !user.profileCompleted)
        ) {
          navigate(getUserDestination(user), { replace: true })
          return
        }

        setGuard({ status: 'allowed', userId: authenticatedUserId })
      } catch (error) {
        if (cancelled) return

        if (error instanceof ApiRequestError && error.status === 401) {
          if (error.body?.error.code === 'ACCOUNT_NOT_PROVISIONED') {
            navigate('/onboarding', { replace: true })
          } else {
            navigate('/login', { replace: true })
          }
          return
        }

        setGuard({
          status: 'error',
          userId: authenticatedUserId,
          message:
            error instanceof Error ? error.message : t('auth.profileLookupFailed'),
        })
      }
    }

    void checkAccess()

    return () => {
      cancelled = true
    }
  }, [api, isLoaded, isSignedIn, navigate, roles, t, userId])

  const currentGuard =
    'userId' in guard && guard.userId === userId
      ? guard
      : { status: 'checking' as const }

  if (!isLoaded || !isSignedIn || !userId || currentGuard.status === 'checking') {
    return (
      <main className="auth-page" aria-busy="true">
        <p>{t('auth.checkingAccount')}</p>
      </main>
    )
  }

  if (currentGuard.status === 'error') {
    return (
      <main className="auth-page">
        <p role="alert">{currentGuard.message}</p>
      </main>
    )
  }

  return <>{children}</>
}
