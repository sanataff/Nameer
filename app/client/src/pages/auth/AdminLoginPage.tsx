import { SignIn } from '@clerk/react-router'
import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { usePageTitle } from '@/hooks/use-page-title'

export function AdminLoginPage() {
  const { t } = useTranslation()

  usePageTitle(t('adminLogin.title'))

  return (
    <AppShell>
      <main className="admin-login-page">
        <div className="admin-login-layout">
          <section className="admin-login-form-side" aria-labelledby="admin-login-title">
            <Card className="admin-login-card">
              <CardHeader className="admin-login-card-header">
                <p className="admin-login-eyebrow">{t('adminLogin.portalLabel')}</p>
                <CardTitle id="admin-login-title" role="heading" aria-level={1}>
                  {t('adminLogin.title')}
                </CardTitle>
                <CardDescription>{t('adminLogin.description')}</CardDescription>
              </CardHeader>

              <CardContent>
                <SignIn
                  routing="hash"
                  signUpUrl="/"
                  fallbackRedirectUrl="/onboarding"
                  signUpFallbackRedirectUrl="/onboarding"
                />
              </CardContent>

              <CardFooter className="admin-login-card-footer">
                <p>{t('adminLogin.accessNote')}</p>
              </CardFooter>
            </Card>
          </section>

          <aside className="admin-login-visual" aria-labelledby="admin-login-brand">
            <div className="admin-login-visual-content">
              <p className="admin-login-brand" id="admin-login-brand">Nameer <span>Admin</span></p>
              <div className="admin-login-visual-icon" aria-hidden="true">
                <ShieldCheck />
              </div>
              <h2>{t('adminLogin.visualTitle')}</h2>
              <p className="admin-login-visual-description">{t('adminLogin.visualDescription')}</p>
            </div>
          </aside>
        </div>
      </main>
    </AppShell>
  )
}
