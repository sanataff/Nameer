import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { formatSAR, type CartProduct } from '../shoppingCart/cart-data'

export function OrderSummary({ items, query }: { items: CartProduct[]; query: string }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  const visible = items.filter((item) => item.name.includes(query.trim()))
  return (
    <section className="checkout-summary" aria-labelledby="checkout-summary-title">
      <div className="checkout-summary-heading">
        <h1 id="checkout-summary-title">{t('business.checkout.summaryTitle')}</h1>
        <strong aria-live="polite">{t('business.checkout.total', { amount: formatSAR(total) })}</strong>
      </div>
      <Button className="checkout-details-button" onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded} aria-controls="checkout-details">{expanded ? t('business.checkout.hideDetails') : t('business.checkout.showDetails')}</Button>
      {(expanded || query.trim()) && (
        <ul id="checkout-details" className="checkout-details">
          {visible.map((item) => <li key={item.id}><span>{item.name} × {item.quantity}</span><span>{formatSAR(item.quantity * item.unitPrice)}</span></li>)}
          {!visible.length && <li>{t('business.checkout.noMatches')}</li>}
        </ul>
      )}
    </section>
  )
}
