import { useEffect, useMemo, useState } from 'react'
import { Check, CircleCheck, CircleX, PackageCheck, ShoppingBag, Star, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  useNotificationsApi,
  type Notification,
  type NotificationType,
} from '@/api/notifications'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

type NotificationsPageProps = {
  unreadCount: number | null
  onNotificationsChanged: () => Promise<void>
}

const PAGE_SIZE = 12

const notificationIcons: Record<NotificationType, LucideIcon> = {
  order_placed: ShoppingBag,
  order_accepted: CircleCheck,
  order_rejected: CircleX,
  order_preparing: PackageCheck,
  order_ready: PackageCheck,
  order_completed: CircleCheck,
  order_cancelled: CircleX,
  verification_submitted: Star,
  verification_approved: CircleCheck,
  verification_rejected: CircleX,
}

export function NotificationsPage({
  unreadCount,
  onNotificationsChanged,
}: NotificationsPageProps) {
  const { t, i18n } = useTranslation()
  const { listNotifications, markNotificationRead, markAllNotificationsRead } =
    useNotificationsApi()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const [savingNotificationId, setSavingNotificationId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [actionError, setActionError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const language = i18n.resolvedLanguage?.split('-')[0] === 'en' ? 'en-SA' : 'ar-SA'
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }),
    [language],
  )

  useEffect(() => {
    let active = true

    listNotifications(1, PAGE_SIZE)
      .then((response) => {
        if (!active) return
        setNotifications(response.data)
        setPage(response.meta.page)
        setTotalPages(response.meta.totalPages)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [listNotifications, reloadKey])

  async function loadMore() {
    if (loadingMore || page >= totalPages) return

    setLoadingMore(true)
    setLoadMoreError(false)
    try {
      const response = await listNotifications(page + 1, PAGE_SIZE)
      setNotifications((current) => [...current, ...response.data])
      setPage(response.meta.page)
      setTotalPages(response.meta.totalPages)
    } catch {
      setLoadMoreError(true)
    } finally {
      setLoadingMore(false)
    }
  }

  async function markRead(notification: Notification) {
    if (notification.readAt || savingNotificationId !== null) return

    setSavingNotificationId(notification.id)
    setActionError(false)
    try {
      const updated = await markNotificationRead(notification.id)
      setNotifications((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      )
      await onNotificationsChanged()
    } catch {
      setActionError(true)
    } finally {
      setSavingNotificationId(null)
    }
  }

  async function markAllRead() {
    if (markingAllRead) return

    setMarkingAllRead(true)
    setActionError(false)
    try {
      await markAllNotificationsRead()
      const readAt = new Date().toISOString()
      setNotifications((current) =>
        current.map((notification) =>
          notification.readAt ? notification : { ...notification, readAt },
        ),
      )
      await onNotificationsChanged()
    } catch {
      setActionError(true)
    } finally {
      setMarkingAllRead(false)
    }
  }

  const hasUnreadNotifications =
    notifications.some((notification) => notification.readAt === null) ||
    (unreadCount !== null && unreadCount > 0)

  return (
    <section className="supplier-notifications" aria-labelledby="supplier-notifications-title">
      <header className="supplier-notifications-header">
        <div>
          <h1 id="supplier-notifications-title">{t('supplierNotifications.title')}</h1>
          {unreadCount !== null && (
            <p>{t('supplierNotifications.unreadCount', { number: unreadCount })}</p>
          )}
        </div>
        <Button
          variant="outline"
          onClick={markAllRead}
          disabled={markingAllRead || savingNotificationId !== null || !hasUnreadNotifications}
        >
          {t('supplierNotifications.markAllRead')}
        </Button>
      </header>

      {actionError && (
        <p role="alert">{t('supplierNotifications.actionError')}</p>
      )}

      {loading ? (
        <div
          className="supplier-notification-list"
          role="status"
          aria-label={t('supplierNotifications.loading')}
        >
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton className="h-20 w-full" key={index} />
          ))}
        </div>
      ) : loadError ? (
        <div role="alert">
          <p>{t('supplierNotifications.loadError')}</p>
          <Button
            variant="outline"
            onClick={() => {
              setLoading(true)
              setLoadError(false)
              setReloadKey((key) => key + 1)
            }}
          >
            {t('supplierNotifications.retry')}
          </Button>
        </div>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent>
            <p>{t('supplierNotifications.empty')}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="supplier-notification-list">
            {notifications.map((notification) => {
              const Icon = notificationIcons[notification.type]
              const referenceId =
                notification.orderId ?? notification.verificationApplicationId ?? ''
              const prefix = `supplierNotifications.events.${notification.type}`
              const unread = notification.readAt === null

              return (
                <Card
                  className="supplier-notification-card"
                  data-unread={unread}
                  key={notification.id}
                >
                  <CardContent>
                    <div className="supplier-notification-heading">
                      <h2>{t(`${prefix}.title`)}</h2>
                      <Icon aria-hidden="true" />
                      {unread && (
                        <Badge variant="secondary">{t('supplierNotifications.unread')}</Badge>
                      )}
                    </div>
                    <p>{t(`${prefix}.description`, { id: referenceId })}</p>
                    <time dateTime={notification.createdAt}>
                      {dateFormat.format(new Date(notification.createdAt))}
                    </time>
                    {unread && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void markRead(notification)}
                        disabled={savingNotificationId !== null || markingAllRead}
                      >
                        <Check data-icon="inline-start" />
                        {t('supplierNotifications.markRead')}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
          {loadMoreError && <p role="alert">{t('supplierNotifications.loadMoreError')}</p>}
          {page < totalPages && (
            <Button
              variant="outline"
              onClick={() => void loadMore()}
              disabled={loadingMore}
            >
              {loadingMore
                ? t('supplierNotifications.loadingMore')
                : t('supplierNotifications.loadMore')}
            </Button>
          )}
        </>
      )}
    </section>
  )
}
