import { useTranslation } from 'react-i18next'
import {
  MessageCircle,
  Search,
  ShoppingBag,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router'

export default function SuccessNavbar() {
  const { t } = useTranslation()
  return (
    <header className="proposal-success-navbar">
      <div className="proposal-success-navbar-inner">
        <Link
          className="proposal-success-avatar"
          to="/business/account-settings"
          aria-label={t('business.common.profile')}
        >
          <UserRound aria-hidden="true" />
        </Link>

        <form
          className="proposal-success-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="sr-only" htmlFor="proposal-success-search">
            {t('business.common.search')}
          </label>
          <Search aria-hidden="true" />
          <input
            id="proposal-success-search"
            type="search"
            placeholder={t('business.common.searchPlaceholder')}
          />
        </form>

        <nav className="proposal-success-actions" aria-label={t('business.common.quickNav')}>
          <Link
            className="proposal-success-icon-button"
            to="/business/chat"
            aria-label={t('business.common.messages')}
          >
            <MessageCircle aria-hidden="true" />
          </Link>
          <Link
            className="proposal-success-icon-button"
            to="/business/cart"
            aria-label={t('business.common.cart')}
          >
            <ShoppingBag aria-hidden="true" />
          </Link>
          <Link className="proposal-success-orders-button" to="/business/orders">
            {t('business.common.myOrders')}
          </Link>
        </nav>
      </div>
    </header>
  )
}
