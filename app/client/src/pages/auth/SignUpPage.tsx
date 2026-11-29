import { SignUp } from '@clerk/react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AppShell } from '@/components/AppShell'
import { usePageTitle } from '@/hooks/use-page-title'

export function SignUpPage() {
  const { t } = useTranslation()

  usePageTitle(t('common.signUp'))

  return (
    <AppShell>
      <main className="auth-page">
        <section className="form-screen" aria-labelledby="signup-title">
          <header className="auth-heading">
            <h1 id="signup-title">{t('common.signUp')}</h1>
            <p>{t('auth.signUpDescription')}</p>
          </header>

          <SignUp
            routing="hash"
            signInUrl="/login"
            fallbackRedirectUrl="/onboarding"
          />

          <p className="auth-switch">
            {t('common.alreadyHaveAccount')}{' '}
            <Link to="/login">{t('common.signIn')}</Link>
          </p>
        </section>
      </main>
    </AppShell>
  )
}
