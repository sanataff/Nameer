import { SignIn } from '@clerk/react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AppShell } from '@/components/AppShell'
import { usePageTitle } from '@/hooks/use-page-title'

export function LoginPage() {
  const { t } = useTranslation()

  usePageTitle(t('login.title'))

  return (
    <AppShell>
      <main className="auth-page">
        <section className="form-screen login-screen" aria-labelledby="login-title">
          <header className="auth-heading">
            <h1 id="login-title">{t('login.title')}</h1>
            <p>{t('login.description')}</p>
          </header>

          <SignIn
            routing="hash"
            signUpUrl="/"
            fallbackRedirectUrl="/onboarding"
            signUpFallbackRedirectUrl="/onboarding"
          />

          <p className="auth-switch">
            {t('common.noAccount')}{' '}
            <Link to="/">{t('common.signUp')}</Link>
          </p>
        </section>
      </main>
    </AppShell>
  )
}
