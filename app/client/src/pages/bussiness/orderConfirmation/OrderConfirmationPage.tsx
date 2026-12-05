import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { DirectionProvider } from '@/components/ui/direction'
import { usePageTitle } from '@/hooks/use-page-title'
import { Navbar } from '../shoppingCart/Navbar'
import { useCart } from '../shoppingCart/cart-context'
import { OrderTracking } from './OrderTracking'
import { OrderDetails } from './OrderDetails'
import { ContactUs } from './ContactUs'
import '@fontsource-variable/noto-sans-arabic'
import '../shoppingCart/shopping-cart.css'
import './order-confirmation.css'
import { Check } from 'lucide-react'

export default function OrderConfirmationPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  usePageTitle(t('business.confirmation.pageTitle'))
  const { submittedOrder } = useCart()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  return (
    <DirectionProvider direction={direction}>
      <div className="order-confirmation-page shopping-cart-page" dir={direction} lang={language}>
        <Navbar query={query} onQueryChange={setQuery} />
        <main className="confirmation-main">
          {submittedOrder ? <>
          <div className="confirmation-success">
            <div className="confirmation-success-icon">
              <Check size={32} />
            </div>
            <h1>{t('business.confirmation.successTitle')}</h1>
            <p>{t('business.confirmation.successDescription')}</p>
          </div>
            <div className="confirmation-panel">
              <OrderTracking />
              <OrderDetails items={submittedOrder.items} query={query} />
              <ContactUs onContact={() => navigate('/business/chat')} />
              <Button nativeButton={false} className="confirmation-home" size="lg" render={<Link to="/business/home-page-cafes" />}>{t('business.confirmation.backHome')}</Button>
            </div>
          </> : <div className="confirmation-panel">
            <h1>{t('business.confirmation.noOrderTitle')}</h1>
            <p>{t('business.confirmation.noOrderDescription')}</p>
            <Button nativeButton={false} render={<Link to="/business/cart" />}>{t('business.confirmation.backToCart')}</Button>
          </div>}
        </main>
      </div>
    </DirectionProvider>
  )
}
