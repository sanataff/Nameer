import { useTranslation } from 'react-i18next'
import { UserRound } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

export function CustomerInfo() {
  const { t } = useTranslation()
  // MOCK PROFILE: no real customer information is fetched or stored.
  return (
    <section className="checkout-customer" aria-label={t('business.checkout.customerInfo')}>
      <Avatar><AvatarFallback><UserRound aria-hidden="true" /></AvatarFallback></Avatar>
      <div><h2>{t('business.checkout.greeting')}</h2><p>{t('business.checkout.phone')} <bdi>050 000 0000</bdi></p></div>
    </section>
  )
}
