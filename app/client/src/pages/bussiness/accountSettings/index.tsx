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
import { useClerk, useUser } from '@clerk/react-router'
import type { t } from 'i18next'
import { useTranslation } from 'react-i18next'

export default function AccountSettingsPage() {
  const [notice, setNotice] = useState('')
    const { signOut } = useClerk()
    const {t} = useTranslation()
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
    <div className="account-settings-page" dir="rtl" lang="ar">
      <Navbar searchLabel="بحث في إعدادات الحساب" />
      <main className="account-settings-main">
        <div className="account-settings-column">
          <div className="account-settings-heading">
            <h1>إعدادات الحساب</h1>
            <Link
              className="account-settings-back"
              to="/business/home-page-cafes"
              aria-label="العودة إلى الصفحة الرئيسية"
            >
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>

          {notice && (
            <div className="account-settings-notice" role="status" aria-live="polite">
              <span>{notice}</span>
              <button
                type="button"
                aria-label="إخفاء الرسالة"
                onClick={() => setNotice('')}
              >
                ×
              </button>
            </div>
          )}

          <div className="account-settings-cards">
            <BusinessDetailsCard onEdit={() => setNotice('تفاصيل المنشأة للعرض فقط.')} />
            <PaymentMethodsCard onEdit={() => setNotice('طرق الدفع للعرض فقط.')} />
            <InvoicesCard
              onDownload={(businessName) =>
                setNotice(`لا يتوفر تنزيل حقيقي لفاتورة ${businessName}.`)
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
