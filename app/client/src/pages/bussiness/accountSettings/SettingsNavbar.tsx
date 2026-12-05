import { useTranslation } from 'react-i18next'
import {
  MessageCircle,
  Search,
  ShoppingBag,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export default function SettingsNavbar() {
  const { t } = useTranslation()
  return (
    <header className="account-settings-navbar">
      <div className="account-settings-navbar-inner">
        <Link
          className="account-settings-avatar"
          to="/business/account-settings"
          aria-label={t('business.common.profile')}
        >
          <UserRound aria-hidden="true" />
        </Link>

        <form
          className="account-settings-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="sr-only" htmlFor="account-settings-search">
            {t('business.common.search')}
          </label>
          <Search aria-hidden="true" />
          <input id="account-settings-search" type="search" placeholder={t('business.common.searchPlaceholder')} />
        </form>

        <nav className="account-settings-nav-actions" aria-label={t('business.common.quickNav')}>
          <Button
            nativeButton={false}
            className="account-settings-nav-icon"
            variant="ghost"
            size="icon"
            aria-label={t('business.common.messages')}
            render={<Link to="/business/chat" />}
          >
            <MessageCircle aria-hidden="true" />
          </Button>
          <Button
            nativeButton={false}
            className="account-settings-nav-icon"
            variant="ghost"
            size="icon"
            aria-label={t('business.common.cart')}
            render={<Link to="/business/cart" />}
          >
            <ShoppingBag aria-hidden="true" />
          </Button>
          <Button
            nativeButton={false}
            className="account-settings-orders-button"
            render={<Link to="/business/orders" />}
          >
            {t('business.common.myOrders')}
          </Button>
        </nav>
      </div>
    </header>
  )
}
