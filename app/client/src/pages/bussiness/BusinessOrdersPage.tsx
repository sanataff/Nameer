import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { CupSoda } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DirectionProvider } from '@/components/ui/direction'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { usePageTitle } from '@/hooks/use-page-title'
import { Navbar } from './shoppingCart/Navbar'
import { useCart } from './shoppingCart/cart-context'
import { mergeCartItems, type CartProduct } from './shoppingCart/cart-data'
import { useOrdersApi, type SupplierOrder, type OrderStatus } from '@/api/orders'
import { useDashboardsApi, type CafeDashboard } from '@/api/dashboards'
import { ApiRequestError } from '@/lib/api'
import '@fontsource-variable/noto-sans-arabic'
import './business-orders.css'
type Order = { id: string; date: string; business: string; price: number; active: boolean; status: OrderStatus; items?: CartProduct[] }
type Panel = { title: string; description: string; order?: Order; type?: 'tracking' }


function createDateFormatter(language: string) {
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : language, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  })
}
function createPriceFormatter(language: string) {
  return new Intl.NumberFormat(language === 'ar' ? 'ar-SA-u-nu-latn' : language)
}

function OrderCard({ order, onDetails, onAction }: {

  order: Order
  onDetails: () => void
  onAction: () => void
}) 
{ 
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const dateFormat = createDateFormatter(language)
  const priceFormat = createPriceFormatter(language)

  return (
    <article className="business-order-card" aria-label={t('business.orders.cardAria', { id: order.id })}>
    <div className="business-order-top">
      <time dateTime={order.date}>{dateFormat.format(new Date(order.date))}</time>
       <span className={`business-order-status ${order.active ? 'active' : 'completed'}`}>
    {t(`business.orders.status.${order.status}`)}
      </span>
    </div>
      <div className="business-order-body">
        <div className="business-order-logo" role="img" aria-label={t('business.orders.cafeLogo')}>
          <span className="business-order-logo-mark"><CupSoda aria-hidden="true" /></span>
          <span lang="en">Creme Cake</span>
        </div>
        <div className="business-order-info">
          <h3>{order.business}</h3>
          <p>{priceFormat.format(order.price)} {t('business.common.currency')}</p>
          <button type="button" className="business-order-details" onClick={onDetails}>{t('business.orders.details')}</button>
        </div>
        <Button size="lg" className="business-order-action" onClick={onAction}>
          {order.status === 'placed'
            ? t('business.orders.cancelOrder')
            : order.active
              ? t('business.orders.trackOrder')
              : t('business.orders.reorder')}
        </Button>
      </div>
    </article>
  )
}

export default function BusinessOrdersPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  const priceFormat = createPriceFormatter(language)
  const navigate = useNavigate()
  const { setItems } = useCart()
  const { listSupplierOrders, updateOrderStatus, createOrderReview } = useOrdersApi()
  const { getCafeDashboard } = useDashboardsApi()
  usePageTitle(t('business.orders.pageTitle'))
  const [query, setQuery] = useState('')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [serverOrders, setServerOrders] = useState<SupplierOrder[]>([])
  const [dashboard, setDashboard] = useState<CafeDashboard | null>(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [reviewSuccess, setReviewSuccess] = useState('')

  const loadOrders = useCallback(async () => {
    try {
      setServerOrders(await listSupplierOrders())
      setError('')
    } catch (loadError) {
      setError(loadError instanceof ApiRequestError ? loadError.message : t('business.orders.loadError'))
    } finally {
      setLoading(false)
    }
  }, [listSupplierOrders, t])

  useEffect(() => {
    // Defer to the next task so the loader state settles before the request starts.
    const timer = window.setTimeout(() => {
      void loadOrders()
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [loadOrders])

  useEffect(() => {
    let active = true

    getCafeDashboard()
      .then((data) => {
        if (active) setDashboard(data)
      })
      .catch(() => {
        if (active) setDashboardError(t('business.orders.summaryError'))
      })
      .finally(() => {
        if (active) setDashboardLoading(false)
      })

    return () => {
      active = false
    }
  }, [getCafeDashboard, t])

  const orders: Order[] = serverOrders.map((order) => ({
    id: order.id,
    date: order.createdAt,
    business: t('business.orders.orderFromCafe'),
    price: order.totalAmount,
    active: ['placed', 'accepted', 'preparing', 'ready'].includes(order.status),
    status: order.status,
    items: order.items.map((item) => ({
      id: item.productId,
      name: item.productName.ar || item.productName.en,
      business: t('business.orders.previousOrder'),
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      image: '',
    })),
  }))
  const visibleOrders = orders.filter((order) =>
    `${order.business} ${order.id}`.includes(query.trim()),
  )

  const trackingStep =
    panel?.order?.status === 'ready'
      ? 2
      : panel?.order?.status === 'preparing' || panel?.order?.status === 'accepted'
        ? 1
        : 0

  function reorder(order: Order) {
    setItems((current) => mergeCartItems(current, order.items ?? []))
    navigate('/business/cart')
  }

  async function cancelOrder(order: Order) {
    setActionError('')
    try {
      await updateOrderStatus(order.id, 'cancelled')
      await loadOrders()
    } catch (cancelError) {
      await loadOrders()
      setActionError(
        cancelError instanceof ApiRequestError
          ? cancelError.body?.error.message ?? cancelError.message
          : t('business.orders.cancelError'),
      )
    }
  }

  function openOrderDetails(order: Order) {
    setReviewRating(5)
    setReviewComment('')
    setReviewError('')
    setReviewSuccess('')
    setPanel({ title: t('business.orders.detailsTitle'), description: t('business.orders.detailsDescription'), order })
  }

  async function submitReview(orderId: string) {
    if (reviewSubmitting) return
    setReviewSubmitting(true)
    setReviewError('')
    setReviewSuccess('')

    try {
      await createOrderReview(orderId, {
        rating: reviewRating,
        ...(reviewComment.trim() ? { comment: reviewComment.trim() } : {}),
      })
      setReviewComment('')
      setReviewSuccess(t('business.orders.reviewSuccess'))
    } catch (reviewFailure) {
      setReviewError(
        reviewFailure instanceof ApiRequestError
          ? reviewFailure.body?.error.message ?? reviewFailure.message
          : t('business.orders.reviewError'),
      )
    } finally {
      setReviewSubmitting(false)
    }
  }

  const dateFormat = createDateFormatter(language)
  return (
    <DirectionProvider direction={direction}>
      <div className="business-orders-page" dir={direction} lang={language}>
        <a className="business-orders-skip" href="#business-orders">{t('business.orders.skip')}</a>
        <Navbar query={query} onQueryChange={setQuery} searchLabel={t('business.orders.searchLabel')} />

        <main id="business-orders" className="business-orders-main" tabIndex={-1}>
          <h1 className="sr-only">{t('business.orders.pageTitle')}</h1>
          {dashboardLoading ? (
            <p className="business-orders-empty" role="status">{t('business.orders.loadingSummary')}</p>
          ) : dashboardError ? (
            <p className="business-orders-empty" role="alert">{dashboardError}</p>
          ) : dashboard ? (
            <section className="business-orders-kpis" aria-label={t('business.orders.summaryLabel')}>
              <article className="business-orders-kpi">
                <span>{t('business.orders.activeOrders')}</span>
                <strong>{dashboard.activeOrderCount.toLocaleString(language)}</strong>
              </article>
              <article className="business-orders-kpi">
                <span>{t('business.orders.recentCompleted')}</span>
                <strong>
                  {dashboard.recentPastOrders
                    .filter((order) => order.status === 'completed')
                    .length.toLocaleString(language)}
                </strong>
              </article>
              <article className="business-orders-kpi">
                <span>{t('business.orders.latestOrdersValue')}</span>
                <strong>
                  {priceFormat.format(
                    dashboard.recentPastOrders.reduce(
                      (total, order) => total + order.totalAmount,
                      0,
                    ),
                  )}{' '}
                  {t('business.common.currency')}
                </strong>
              </article>
            </section>
          ) : null}
          {loading && <p className="business-orders-empty" role="status">{t('business.orders.loading')}</p>}
          {error && <p className="business-orders-empty" role="alert">{error}</p>}
          {actionError && <p className="business-orders-empty" role="alert">{actionError}</p>}
          {([true, false] as const).map((active) => {
            const sectionOrders = visibleOrders.filter((order) => order.active === active)
            const title = active ? t('business.orders.activeSection') : t('business.orders.previousSection')
            return (
              <section key={title} className="business-orders-section" aria-labelledby={active ? 'active-orders-title' : 'previous-orders-title'}>
                <h2 id={active ? 'active-orders-title' : 'previous-orders-title'}>{title}</h2>
                <div className="business-orders-list">
                  {sectionOrders.map((order) => (
                    <OrderCard key={order.id} order={order}
                      onDetails={() => openOrderDetails(order)}
                      onAction={() => {
                        if (order.status === 'placed') {
                          void cancelOrder(order)
                          return
                        }
                        if (active) {
                          setPanel({ type: 'tracking', title: t('business.orders.trackingTitle'), description: t('business.orders.trackingDescription'), order })
                        } else {
                          reorder(order)
                        }
                      }} />
                  ))}
                  {sectionOrders.length === 0 && <p className="business-orders-empty" role="status">{t('business.orders.noMatches')}</p>}
                </div>
              </section>
            )
          })}
        </main>

        <Dialog open={panel !== null} onOpenChange={(open) => { if (!open) setPanel(null) }}>
          <DialogContent dir={direction} lang={language} closeLabel={t('business.orders.close')}>
            <DialogHeader>
              <DialogTitle>{panel?.title}</DialogTitle>
              <DialogDescription>{panel?.description}</DialogDescription>
            </DialogHeader>
            {panel?.type === 'tracking' && (
  <div className="business-tracking">
    {(['received', 'preparing', 'onTheWay', 'delivered'] as const).map((step, index) => (
      <div className="business-tracking-step" key={step}>
        <span
          className={`business-tracking-dot ${index <= trackingStep ? 'completed' : ''}`}
        >
          {index <= trackingStep ? '✓' : '○'}
        </span>
        <span>{t(`business.orders.trackingSteps.${step}`)}</span>
      </div>
    ))}
  </div>
        )}
            {panel?.order && (
              <dl className="business-order-summary">
                <div><dt>{t('business.orders.orderNumber')}</dt><dd>{panel.order.id}</dd></div>
                <div><dt>{t('business.orders.cafe')}</dt><dd>{panel.order.business}</dd></div>
                <div><dt>{t('business.orders.orderDate')}</dt><dd>{dateFormat.format(new Date(panel.order.date))}</dd></div>
                <div><dt>{t('business.orders.total')}</dt><dd>{priceFormat.format(panel.order.price)} {t('business.common.currency')}</dd></div>
              </dl>
            )}
            {panel?.order?.status === 'completed' && panel.type !== 'tracking' && (
              <form
                className="business-review-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  void submitReview(panel!.order!.id)
                }}
              >
                <h3>{t('business.orders.reviewTitle')}</h3>
                <label>
                  {t('business.orders.ratingLabel')}
                  <select
                    value={reviewRating}
                    onChange={(event) => setReviewRating(Number(event.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((value) => (
                      <option key={value} value={value}>
                        {t('business.orders.ratingValue', { value: value.toLocaleString(language) })}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('business.orders.notesLabel')}
                  <Textarea
                    value={reviewComment}
                    maxLength={1000}
                    onChange={(event) => setReviewComment(event.target.value)}
                    placeholder={t('business.orders.notesPlaceholder')}
                  />
                </label>
                {reviewError && <p className="business-review-message" role="alert">{reviewError}</p>}
                {reviewSuccess && <p className="business-review-message" role="status">{reviewSuccess}</p>}
                <Button type="submit" disabled={reviewSubmitting}>
                  {reviewSubmitting ? t('business.orders.submittingReview') : t('business.orders.submitReview')}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
        
      </div>
    </DirectionProvider>
  )
}
