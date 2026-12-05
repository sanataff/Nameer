import { useTranslation } from 'react-i18next'
import {
  Bell,
  MessageCircle,
  Search,
  ShoppingBag,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router'

type ProposalNavbarProps = {
  onAction: (message: string) => void
}

export default function ProposalNavbar({ onAction }: ProposalNavbarProps) {
  const { t } = useTranslation()
  return (
    <header className="proposal-navbar">
      <div className="proposal-navbar-inner">
        <Link
          className="proposal-avatar"
          to="/business/account-settings"
          aria-label={t('business.common.profile')}
        >
          <UserRound aria-hidden="true" />
          <span className="proposal-avatar-status" aria-hidden="true" />
        </Link>

        <form
          className="proposal-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="sr-only" htmlFor="proposal-search">
            {t('business.common.searchNameer')}
          </label>
          <Search aria-hidden="true" />
          <input id="proposal-search" type="search" placeholder={t('business.proposal.searchLabel')} />
          <kbd aria-hidden="true">⌘ K</kbd>
        </form>

        <nav className="proposal-nav-actions" aria-label={t('business.common.quickNav')}>
          <Link
            className="proposal-nav-icon"
            to="/business/chat"
            aria-label={t('business.common.messages')}
          >
            <MessageCircle aria-hidden="true" />
            <span className="proposal-nav-unread" aria-hidden="true" />
          </Link>
          <button
            className="proposal-nav-icon proposal-nav-secondary"
            type="button"
            aria-label={t('business.common.notifications')}
            onClick={() => onAction(t('business.proposal.noNotifications'))}
          >
            <Bell aria-hidden="true" />
          </button>
          <Link
            className="proposal-nav-icon proposal-nav-secondary"
            to="/business/cart"
            aria-label={t('business.common.cart')}
          >
            <ShoppingBag aria-hidden="true" />
          </Link>
          <Link
            className="proposal-orders-button"
            to="/business/orders"
          >
            {t('business.common.myOrders')}
          </Link>
        </nav>
      </div>
    </header>
  )
}
