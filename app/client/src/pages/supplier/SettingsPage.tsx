import { useState } from 'react'
import { useClerk, useUser } from '@clerk/react-router'
import { LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import './settings.css'

type SettingsPageProps = {
  businessName: string
}

export function SettingsPage({ businessName }: SettingsPageProps) {
  const { t } = useTranslation()
  const { signOut } = useClerk()
  const { user } = useUser()
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState(false)

  const notProvided = t('supplierSettings.account.notProvided')
  const displayBusinessName =
    businessName || user?.fullName || notProvided
  const email = user?.primaryEmailAddress?.emailAddress || notProvided

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(false)

    try {
      await signOut({ redirectUrl: '/login' })
    } catch {
      setSignOutError(true)
      setSigningOut(false)
    }
  }

  return (
    <section
      className="supplier-settings"
      aria-labelledby="supplier-settings-title"
    >
      <header className="supplier-settings-header">
        <p className="dashboard-eyebrow">{t('supplierSettings.eyebrow')}</p>
        <h1 id="supplier-settings-title">{t('supplierSettings.title')}</h1>
        <p>{t('supplierSettings.description')}</p>
      </header>

      <Card className="supplier-settings-card">
        <CardHeader>
          <CardTitle className="supplier-settings-card-title">
            <UserRound aria-hidden="true" />
            {t('supplierSettings.account.title')}
          </CardTitle>
          <CardDescription>
            {t('supplierSettings.account.description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="supplier-settings-details">
            <div className="supplier-settings-row">
              <dt>{t('supplierSettings.account.businessName')}</dt>
              <dd>{displayBusinessName}</dd>
            </div>
            <div className="supplier-settings-row">
              <dt>{t('supplierSettings.account.email')}</dt>
              <dd>{email}</dd>
            </div>
            <div className="supplier-settings-row">
              <dt>{t('supplierSettings.account.role')}</dt>
              <dd>{t('supplierSettings.account.supplierRole')}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="supplier-settings-card">
        <CardHeader>
          <CardTitle className="supplier-settings-card-title">
            <ShieldCheck aria-hidden="true" />
            {t('supplierSettings.session.title')}
          </CardTitle>
          <CardDescription>
            {t('supplierSettings.session.description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            disabled={signingOut}
            onClick={() => {
              void handleSignOut()
            }}
          >
            <LogOut data-icon="inline-start" />
            {signingOut
              ? t('supplierSettings.session.loggingOut')
              : t('supplierSettings.session.logout')}
          </Button>
          {signOutError && (
            <p className="supplier-settings-error" role="alert">
              {t('supplierSettings.session.error')}
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
