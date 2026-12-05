import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { DirectionProvider } from '@/components/ui/direction'
import { usePageTitle } from '@/hooks/use-page-title'
import { Navbar } from './Navbar'
import { CartItemList } from './CartItemList'
import { OrderSummary } from './OrderSummary'
import { useCart } from './cart-context'
import '@fontsource-variable/noto-sans-arabic'
import './shopping-cart.css'

export default function ShoppingCartPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  usePageTitle(t('business.cart.title'))
  const { items, setItems } = useCart()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const visibleItems = items.filter((item) => item.name.includes(query.trim()))

  function updateQuantity(id: string, quantity: number) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) return
    setItems((current) => current.map((item) => item.id === id ? { ...item, quantity } : item))
  }

  return (
    <DirectionProvider direction={direction}>
      <div className="shopping-cart-page" dir={direction} lang={language}>
        <Navbar query={query} onQueryChange={setQuery} />
        <main className="shopping-cart-main">
          <h1>{t('business.cart.title')}</h1>
          <div className="shopping-cart-layout">
            <div>
              {items.length > 0 && visibleItems.length === 0
                ? <p className="shopping-cart-empty" role="status">{t('business.cart.emptySearch')}</p>
                : <CartItemList items={visibleItems} onQuantityChange={updateQuantity}
                    onRemove={(id) => setItems((current) => current.filter((item) => item.id !== id))} />}
            </div>
            {/* The summary includes the entire cart, even while search filters the list. */}
            <OrderSummary items={items} onCheckout={() => navigate('/business/checkout')} />
          </div>
        </main>
      </div>
    </DirectionProvider>
  )
}
