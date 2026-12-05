import { useState } from 'react'
import { ArrowRight, LogOut } from 'lucide-react'
import { Link } from 'react-router'
import '@fontsource-variable/noto-sans-arabic'
import { Button } from '@/components/ui/button'
import { Navbar } from '../shoppingCart/Navbar'
import BusinessDetailsCard from './BusinessDetailsCard'
import PaymentMethodsCard from './PaymentMethodsCard'
import InvoicesCard from './InvoicesCard'
import './accountSettings.css'
import { useClerk } from '@clerk/react-router'
import { useTranslation } from 'react-i18next'

export default function AccountSettingsPage() {
  const [notice, setNotice] = useState('')
    const { signOut } = useClerk()
    const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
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
    <div className="account-settings-page" dir={direction} lang={language}>
      <Navbar searchLabel={t('business.accountSettings.searchLabel')} />
      <main className="account-settings-main">
        <div className="account-settings-column">
          <div className="account-settings-heading">
            <h1>{t('business.accountSettings.title')}</h1>
            <Link
              className="account-settings-back"
              to="/business/home-page-cafes"
              aria-label={t('business.accountSettings.backAria')}
            >
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>

          {notice && (
            <div className="account-settings-notice" role="status" aria-live="polite">
              <span>{notice}</span>
              <button
                type="button"
                aria-label={t('business.accountSettings.dismiss')}
                onClick={() => setNotice('')}
              >
                ×
              </button>
            </div>
          )}

          <div className="account-settings-cards">
            <BusinessDetailsCard onEdit={() => setNotice(t('business.accountSettings.businessDetailsOnly'))} />
            <PaymentMethodsCard onEdit={() => setNotice(t('business.accountSettings.paymentMethodsOnly'))} />
            <InvoicesCard
              onDownload={(businessName) =>
                setNotice(t('business.accountSettings.invoiceDownloadUnavailable', { name: businessName }))
              }
            />
          </div>

          <Button
            className="account-settings-logout"
            type="button"
            variant="outline"
                        disabled={signingOut}

            onClick={()=>handleSignOut()}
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
        </div>
      </main>
    </div>
  )
}
