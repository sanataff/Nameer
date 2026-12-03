import { CreditCard, PackageCheck, ShoppingBag, Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '@/components/ui/card'

// TODO(api-integration): Replace this static list with
//   GET   /api/v1/notifications?page&limit
//   PATCH /api/v1/notifications/:notificationId/read
//   PATCH /api/v1/notifications/read-all
// Items are { id, type, orderId, verificationApplicationId, createdAt, readAt }
// with no title/body, so map `type` (`order_*`, `verification_*`) to the
// translation keys/icons below and show unread when `readAt` is null. Use the
// `meta` pagination fields, mark read on open, and refresh the unread badge.
// Consider adding title/body to the backend response for localized text.


export function NotificationsPage() {
  const { t } = useTranslation()

  return (
    <section className="supplier-notifications" aria-labelledby="supplier-notifications-title">
      <h1 id="supplier-notifications-title">{t('supplierNotifications.title')}</h1>
      <div className="supplier-notification-list">
        {notificationItems.map(({ title, description, Icon }) => (
          <Card className="supplier-notification-card" key={title}>
            <CardContent>
              <div className="supplier-notification-heading">
                <h2>{t(`supplierNotifications.${title}`)}</h2>
                <Icon aria-hidden="true" />
              </div>
              <p>{t(`supplierNotifications.${description}`)}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
