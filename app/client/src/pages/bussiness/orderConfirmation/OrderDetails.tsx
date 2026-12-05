import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatSAR, type CartProduct } from '../shoppingCart/cart-data'

function PurchasedProduct({ item }: { item: CartProduct }) {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  return (
    <li className="confirmation-product">
      {failed ? <div className="confirmation-product-image" role="img" aria-label={item.name}>{item.name}</div>
        : <img className="confirmation-product-image" src={item.image} alt={item.name} onError={() => setFailed(true)} />}
      <div><h3>{item.name}</h3><p>{t('business.confirmation.quantity', { count: item.quantity })}</p></div>
      <p>{t('business.confirmation.subtotal', { amount: formatSAR(item.quantity * item.unitPrice) })}</p>
    </li>
  )
}

export function OrderDetails({ items, query }: { items: CartProduct[]; query: string }) {
  const { t } = useTranslation()
  const visible = items.filter((item) => item.name.includes(query.trim()))
  return (
    <section className="confirmation-order-details" aria-labelledby="confirmation-details-title">
      <h2 id="confirmation-details-title">{t('business.confirmation.detailsTitle')}</h2>
      <ul>{visible.map((item) => <PurchasedProduct key={item.id} item={item} />)}</ul>
      {!visible.length && <p role="status">{t('business.confirmation.noMatches')}</p>}
      <p className="confirmation-total">{t('business.confirmation.orderTotal', { amount: formatSAR(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)) })}</p>
    </section>
  )
}
