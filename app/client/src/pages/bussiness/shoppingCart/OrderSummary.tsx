import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { formatSAR, type CartProduct } from './cart-data'

type Props = { items: CartProduct[]; onCheckout: () => void }

export function OrderSummary({ items, onCheckout }: Props) {
  const { t } = useTranslation()
  const businesses = [...new Set(items.map((item) => item.business))]
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  return (
    <aside className="shopping-cart-summary" aria-labelledby="cart-summary-title">
      <h2 id="cart-summary-title">{t('business.cart.summaryTitle')}</h2>
      <p>{businesses.length ? t('business.cart.orderFrom', { businesses: businesses.join('، ') }) : t('business.cart.emptySummary')}</p>
      <p aria-live="polite" aria-atomic="true">{t('business.cart.total', { amount: formatSAR(total) })}</p>
      <Button size="lg" disabled={items.length === 0} onClick={onCheckout}>{t('business.cart.checkout')}</Button>
    </aside>
  )
}
