import { useTranslation } from 'react-i18next'
import {
  MessageCircle,
  Search,
  ShoppingBag,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router'

type ProductsNavbarProps = {
  search: string
  onSearchChange: (value: string) => void
}

export default function ProductsNavbar({
  search,
  onSearchChange,
}: ProductsNavbarProps) {
  const { t } = useTranslation()
  return (
    <header className="browse-products-navbar">
      <div className="browse-products-navbar-inner">
        <Link
          className="browse-products-avatar"
          to="/business/account-settings"
          aria-label={t('business.common.profile')}
        >
          <UserRound aria-hidden="true" />
        </Link>

        <form
          className="browse-products-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="sr-only" htmlFor="browse-products-search">
            {t('business.browseProducts.searchLabel')}
          </label>
          <Search aria-hidden="true" />
          <input
            id="browse-products-search"
            type="search"
            placeholder={t('business.common.searchPlaceholder')}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </form>

        <nav className="browse-products-nav-actions" aria-label={t('business.common.quickNav')}>
          <Link
            className="browse-products-icon-button"
            to={`/business/chat?contact=${encodeURIComponent(t('business.browseProducts.title'))}`}
            aria-label={t('business.common.messages')}
          >
            <MessageCircle aria-hidden="true" />
          </Link>
          <Link
            className="browse-products-icon-button"
            to="/business/cart"
            aria-label={t('business.common.cart')}
          >
            <ShoppingBag aria-hidden="true" />
          </Link>
          <Link
            className="browse-products-orders-button"
            to="/business/orders"
          >
            {t('business.common.myOrders')}
          </Link>
        </nav>
      </div>
    </header>
  )
}
