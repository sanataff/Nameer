import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell, House, MessageCircle, Search, ShoppingBag, ShoppingCart, UserRound } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useCart } from './cart-context'
import './shopping-cart.css'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'

type Props = {
  searchLabel?: string
  onNotification?: () => void
} & (
  | { query: string; onQueryChange: (value: string) => void }
  | { query?: never; onQueryChange?: never }
)

export function Navbar({
  query,
  onQueryChange,
  searchLabel,
  onNotification,
}: Props) {
  const { t } = useTranslation()
  const location = useLocation()
  const { items } = useCart()
  const [localQuery, setLocalQuery] = useState('')
  const cartCount = items.reduce((total, item) => total + item.quantity, 0)
  const searchValue = query ?? localQuery
  const resolvedSearchLabel = searchLabel ?? t('business.common.searchNameer')
  const showHomeButton = ![
    '/business',
    '/business/home-page-cafes',
    'business/account-settings',
    '/business/chat',
    '/business/order-confirmation',
    '/business/propose-to-local-provider/success',
  ].includes(location.pathname)

  function updateQuery(value: string) {
    if (onQueryChange) {
      onQueryChange(value)
    } else {
      setLocalQuery(value)
    }
  }

  return (
    <header className="shopping-cart-header">
      <nav aria-label={t('business.common.mainNav')}>
        <Button nativeButton={false} variant="ghost" size="icon-lg" aria-label={t('business.common.profile')}
          render={<Link to="/business/account-settings" />}>
          <Avatar><AvatarFallback><UserRound /></AvatarFallback></Avatar>
        </Button>
           <LanguageSwitcher />
        <form className="shopping-cart-search" role="search" onSubmit={(event) => event.preventDefault()}>
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder={t('business.common.searchPlaceholder')} aria-label={resolvedSearchLabel} value={searchValue}
            onChange={(event) => updateQuery(event.target.value)} />
        </form>
        <div className="shopping-cart-nav-actions">
          {showHomeButton && (
            <Button
              nativeButton={false}
              variant="outline"
              size="lg"
              render={<Link to="/business/home-page-cafes" />}
            >
              <House data-icon="inline-start" />
              {t('business.common.home')}
            </Button>
          )}
          <Button nativeButton={false} variant="ghost" size="icon-lg" render={<Link to="/business/cart" aria-current={location.pathname === '/business/cart' ? 'page' : undefined} aria-label={t('business.common.cartWithCount', { count: cartCount })} />}><ShoppingCart /></Button>
          <Button nativeButton={false} variant="ghost" size="icon-lg" aria-label={t('business.common.messages')}
            render={<Link to="/business/chat" aria-current={location.pathname === '/business/chat' ? 'page' : undefined} />}><MessageCircle /></Button>
          {onNotification && (
            <Button type="button" variant="ghost" size="icon-lg" aria-label={t('business.common.notifications')} onClick={onNotification}>
              <Bell />
            </Button>
          )}
          <Button nativeButton={false} size="lg" render={<Link to="/business/orders" aria-current={location.pathname === '/business/orders' ? 'page' : undefined} />}><ShoppingBag data-icon="inline-start" />{t('business.common.orders')}</Button>
        </div>
      </nav>
    </header>
  )
}
