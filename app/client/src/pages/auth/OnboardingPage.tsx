import { ChefHat, Store } from 'lucide-react'
import { useAuth } from '@clerk/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  ApiRequestError,
  useApi,
  type ApiUser,
} from '@/lib/api'
import { getUserDestination } from '@/lib/auth-routing'

type PublicRole = 'producer' | 'cafe'

export function OnboardingPage() {
  const { isLoaded, isSignedIn } = useAuth()
  const { t } = useTranslation()
  const api = useApi()
  const navigate = useNavigate()
  const [role, setRole] = useState<PublicRole | null>(null)
  const [checking, setChecking] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!isLoaded) return

    if (!isSignedIn) {
      navigate('/login', { replace: true })
      return
    }

    let cancelled = false

    async function checkAccount() {
      try {
        const data = await api<{ user: ApiUser }>('/auth/me')
        if (cancelled) return
        navigate(getUserDestination(data.user), { replace: true })
      } catch (error) {
        if (cancelled) return

        if (
          error instanceof ApiRequestError &&
          error.status === 401 &&
          error.body?.error.code === 'ACCOUNT_NOT_PROVISIONED'
        ) {
          setChecking(false)
          return
        }

        if (error instanceof ApiRequestError && error.status === 401) {
          navigate('/login', { replace: true })
          return
        }

        setChecking(false)
        setMessage(
          error instanceof Error ? error.message : t('auth.profileLookupFailed'),
        )
      }
    }

    void checkAccount()

    return () => {
      cancelled = true
    }
  }, [api, isLoaded, isSignedIn, navigate, t])

  async function handleRoleSelect(selectedRole: PublicRole) {
    if (submitting) return
    setMessage('')
    setRole(selectedRole)
    setSubmitting(true)

    try {
      await api<{ user: ApiUser }>('/auth/onboarding', {
        method: 'POST',
        body: { role: selectedRole },
      })

      navigate(
        selectedRole === 'producer' ? '/register/supplier' : '/register/cafe',
        { replace: true },
      )
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.status === 409 &&
        error.body?.error.code === 'ALREADY_ONBOARDED'
      ) {
        try {
          const data = await api<{ user: ApiUser }>('/auth/me')
          navigate(getUserDestination(data.user), { replace: true })
          return
        } catch {
          setMessage(t('auth.profileLookupFailed'))
          setRole(null)
          return
        }
      }

      if (error instanceof ApiRequestError && error.status === 401) {
        navigate('/login', { replace: true })
        return
      }

      setRole(null)
      setMessage(
        error instanceof Error ? error.message : t('auth.profileCreateFailed'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (!isLoaded || checking) {
    return (
      <main className="auth-page" aria-busy="true">
        <p>Checking your account…</p>
      </main>
    )
  }

  if (!isSignedIn) return null

  return (
    <main className="auth-page">
      <section className="role-screen" aria-labelledby="onboarding-title">
        <header className="auth-heading">
          <h1 id="onboarding-title">{t('auth.onboardingTitle')}</h1>
          <p>{t('auth.onboardingDescription')}</p>
        </header>

        <ToggleGroup
          aria-label={t('auth.accountType')}
          className="role-options"
          value={role ? [role] : []}
          variant="outline"
          spacing={5}
          disabled={submitting}
          onValueChange={(values) => {
            const selectedRole = values[0]
            if (selectedRole === 'producer' || selectedRole === 'cafe') {
              void handleRoleSelect(selectedRole)
            }
          }}
        >
          <ToggleGroupItem value="producer" className="role-option">
            <span className="role-illustration" aria-hidden="true">
              <ChefHat />
            </span>
            <span className="role-option-label">
              {t('roleSelection.supplier')}
            </span>
          </ToggleGroupItem>

          <ToggleGroupItem value="cafe" className="role-option">
            <span className="role-illustration" aria-hidden="true">
              <Store />
            </span>
            <span className="role-option-label">{t('roleSelection.cafe')}</span>
          </ToggleGroupItem>
        </ToggleGroup>

        {submitting ? <p>{t('auth.creatingProfile')}</p> : null}
        {message ? <p className="form-feedback form-error" role="alert">{message}</p> : null}
      </section>
    </main>
  )
}
