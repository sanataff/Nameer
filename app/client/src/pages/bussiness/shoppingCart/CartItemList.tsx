import { useTranslation } from 'react-i18next'
import { CartItem } from './CartItem'
import type { CartProduct } from './cart-data'

type Props = { items: CartProduct[]; onQuantityChange: (id: string, quantity: number) => void; onRemove: (id: string) => void }

export function CartItemList({ items, onQuantityChange, onRemove }: Props) {
  const { t } = useTranslation()
  return (
    <section className="shopping-cart-items" aria-label={t('business.cart.itemsLabel')}>
      {items.length === 0
        ? <p className="shopping-cart-empty" role="status">{t('business.cart.empty')}</p>
        : items.map((item) => <CartItem key={item.id} item={item} onQuantityChange={onQuantityChange} onRemove={onRemove} />)}
    </section>
  )
}
