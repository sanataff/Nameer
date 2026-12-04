import { Bell } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'

type SupplierHeaderProps = {
  view: 'dashboard' | 'products' | 'orders' | 'notifications' | 'chat' | 'settings'
  unreadNotificationCount: number | null
  unreadNotificationCountError: boolean
}

function getBusinessName(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'businessName' in state &&
    typeof state.businessName === 'string'
  ) {
    return state.businessName
  }

  return ''
}

export default function SupplierHeader({
  view,
  unreadNotificationCount,
  unreadNotificationCountError,
}: SupplierHeaderProps) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const businessName = getBusinessName(location.state)
  const notificationLabel = unreadNotificationCountError
    ? t('supplierNotifications.countUnavailable')
    : unreadNotificationCount !== null && unreadNotificationCount > 0
      ? t('supplierNotifications.unreadCount', { number: unreadNotificationCount })
      : t('supplierDashboard.notifications')

  return (
    <header className="dashboard-topbar">
      <SidebarTrigger aria-label={t('supplierDashboard.toggleNavigation')} />
      <nav className="dashboard-breadcrumb" aria-label={t('supplierDashboard.navigation')}>
        <span>{businessName || t('supplierDashboard.defaultBusinessName')}</span>
        <span className="dashboard-breadcrumb-separator" aria-hidden="true">/</span>
        <strong>
          {view === 'products'
            ? t('supplierProducts.title')
            : view === 'orders'
              ? t('supplierOrders.title')
              : view === 'notifications'
                ? t('supplierNotifications.title')
                : view === 'chat'
                  ? t('supplierChat.title')
                  : view === 'settings'
                    ? t('supplierSettings.title')
                    : t('supplierDashboard.title')}
        </strong>
      </nav>
      <div className="dashboard-topbar-actions">
        <Button
          variant="ghost"
          size="icon"
          type="button"
          className="supplier-notifications-trigger"
          aria-label={notificationLabel}
          onClick={() => navigate('/supplier/notifications', { state: location.state })}
        >
          <Bell aria-hidden="true" />
          {unreadNotificationCountError ? (
            <Badge className="supplier-notification-count" variant="destructive" aria-hidden="true">
              !
            </Badge>
          ) : unreadNotificationCount !== null && unreadNotificationCount > 0 ? (
            <Badge className="supplier-notification-count" variant="destructive" aria-hidden="true">
              {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
            </Badge>
          ) : null}
        </Button>
        <Avatar aria-label={businessName || t('supplierDashboard.profileFallback')}>
          <AvatarFallback>
            {businessName.slice(0, 1) || t('supplierDashboard.profileFallback')}
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  )
}