import { useCallback, useEffect, useState } from 'react'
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


const dateFormat = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
})
const priceFormat = new Intl.NumberFormat('ar-SA-u-nu-latn')

function OrderCard({ order, onDetails, onAction }: {

  order: Order
  onDetails: () => void
  onAction: () => void
}) 
{ 




  return (
    <article className="business-order-card" aria-label={`طلب رقم ${order.id}`}>
    <div className="business-order-top">
      <time dateTime={order.date}>{dateFormat.format(new Date(order.date))}</time>
       <span className={`business-order-status ${order.active ? 'active' : 'completed'}`}>
    {order.status === 'placed' ? 'جديد' : order.status === 'accepted' ? 'مقبول' : order.status === 'preparing' ? 'قيد التجهيز' : order.status === 'ready' ? 'جاهز' : order.status === 'completed' ? 'مكتمل' : order.status === 'cancelled' ? 'ملغى' : 'مرفوض'}
      </span>
    </div>
      <div className="business-order-body">
        <div className="business-order-logo" role="img" aria-label="شعار مقهى ليلى">
          <span className="business-order-logo-mark"><CupSoda aria-hidden="true" /></span>
          <span lang="en">Creme Cake</span>
        </div>
        <div className="business-order-info">
          <h3>{order.business}</h3>
          <p>{priceFormat.format(order.price)} ريال</p>
          <button type="button" className="business-order-details" onClick={onDetails}>عرض التفاصيل</button>
        </div>
        <Button size="lg" className="business-order-action" onClick={onAction}>
          {order.status === 'placed'
            ? 'إلغاء الطلب'
            : order.active
              ? 'تتبع الطلب'
              : 'إعادة الطلب'}
        </Button>
      </div>
    </article>
  )
}

export default function BusinessOrdersPage() {
  const navigate = useNavigate()
  const { setItems } = useCart()
  const { listSupplierOrders, updateOrderStatus, createOrderReview } = useOrdersApi()
  const { getCafeDashboard } = useDashboardsApi()
  usePageTitle('طلباتك')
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
      setError(loadError instanceof ApiRequestError ? loadError.message : 'تعذر تحميل الطلبات.')
    } finally {
      setLoading(false)
    }
  }, [listSupplierOrders])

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
        if (active) setDashboardError('تعذر تحميل ملخص الطلبات.')
      })
      .finally(() => {
        if (active) setDashboardLoading(false)
      })

    return () => {
      active = false
    }
  }, [getCafeDashboard])

  const orders: Order[] = serverOrders.map((order) => ({
    id: order.id,
    date: order.createdAt,
    business: 'طلب من المقهى',
    price: order.totalAmount,
    active: ['placed', 'accepted', 'preparing', 'ready'].includes(order.status),
    status: order.status,
    items: order.items.map((item) => ({
      id: item.productId,
      name: item.productName.ar || item.productName.en,
      business: 'طلب سابق',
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
          : 'تعذر إلغاء الطلب.',
      )
    }
  }

  function openOrderDetails(order: Order) {
    setReviewRating(5)
    setReviewComment('')
    setReviewError('')
    setReviewSuccess('')
    setPanel({ title: 'تفاصيل الطلب', description: 'تفاصيل الطلب.', order })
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
      setReviewSuccess('تم إرسال تقييمك، شكراً لك.')
    } catch (reviewFailure) {
      setReviewError(
        reviewFailure instanceof ApiRequestError
          ? reviewFailure.body?.error.message ?? reviewFailure.message
          : 'تعذر إرسال التقييم. حاول مرة أخرى.',
      )
    } finally {
      setReviewSubmitting(false)
    }
  }

  return (
    <DirectionProvider direction="rtl">
      <div className="business-orders-page" dir="rtl" lang="ar">
        <a className="business-orders-skip" href="#business-orders">انتقل إلى الطلبات</a>
        <Navbar query={query} onQueryChange={setQuery} searchLabel="ابحث باسم المقهى أو رقم الطلب" />

        <main id="business-orders" className="business-orders-main" tabIndex={-1}>
          <h1 className="sr-only">طلباتك</h1>
          {dashboardLoading ? (
            <p className="business-orders-empty" role="status">جارٍ تحميل ملخص الطلبات...</p>
          ) : dashboardError ? (
            <p className="business-orders-empty" role="alert">{dashboardError}</p>
          ) : dashboard ? (
            <section className="business-orders-kpis" aria-label="ملخص الطلبات">
              <article className="business-orders-kpi">
                <span>طلبات نشطة</span>
                <strong>{dashboard.activeOrderCount.toLocaleString('ar-SA')}</strong>
              </article>
              <article className="business-orders-kpi">
                <span>مكتملة مؤخراً</span>
                <strong>
                  {dashboard.recentPastOrders
                    .filter((order) => order.status === 'completed')
                    .length.toLocaleString('ar-SA')}
                </strong>
              </article>
              <article className="business-orders-kpi">
                <span>قيمة آخر الطلبات</span>
                <strong>
                  {priceFormat.format(
                    dashboard.recentPastOrders.reduce(
                      (total, order) => total + order.totalAmount,
                      0,
                    ),
                  )}{' '}
                  ريال
                </strong>
              </article>
            </section>
          ) : null}
          {loading && <p className="business-orders-empty" role="status">جارٍ تحميل الطلبات...</p>}
          {error && <p className="business-orders-empty" role="alert">{error}</p>}
          {actionError && <p className="business-orders-empty" role="alert">{actionError}</p>}
          {([true, false] as const).map((active) => {
            const sectionOrders = visibleOrders.filter((order) => order.active === active)
            const title = active ? 'طلبات قيد التنفيذ' : 'الطلبات السابقة'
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
                          setPanel({ type: 'tracking', title: 'تتبع الطلب', description: 'حالة طلبك الحالية', order })
                        } else {
                          reorder(order)
                        }
                      }} />
                  ))}
                  {sectionOrders.length === 0 && <p className="business-orders-empty" role="status">لا توجد طلبات مطابقة لبحثك.</p>}
                </div>
              </section>
            )
          })}
        </main>

        <Dialog open={panel !== null} onOpenChange={(open) => { if (!open) setPanel(null) }}>
          <DialogContent dir="rtl" lang="ar" closeLabel="إغلاق">
            <DialogHeader>
              <DialogTitle>{panel?.title}</DialogTitle>
              <DialogDescription>{panel?.description}</DialogDescription>
            </DialogHeader>
            {panel?.type === 'tracking' && (
  <div className="business-tracking">
    {[
      'تم استلام الطلب',
      'قيد التجهيز',
      'الطلب بالطريق',
      'تم تسليم الطلب'
    ].map((step, index) => (
      <div className="business-tracking-step" key={step}>
        <span
          className={`business-tracking-dot ${index <= trackingStep ? 'completed' : ''}`}
        >
          {index <= trackingStep ? '✓' : '○'}
        </span>
        <span>{step}</span>
      </div>
    ))}
  </div>
        )}
            {panel?.order && (
              <dl className="business-order-summary">
                <div><dt>رقم الطلب</dt><dd>{panel.order.id}</dd></div>
                <div><dt>المقهى</dt><dd>{panel.order.business}</dd></div>
                <div><dt>تاريخ الطلب</dt><dd>{dateFormat.format(new Date(panel.order.date))}</dd></div>
                <div><dt>الإجمالي</dt><dd>{priceFormat.format(panel.order.price)} ريال</dd></div>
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
                <h3>قيّم هذا الطلب</h3>
                <label>
                  التقييم
                  <select
                    value={reviewRating}
                    onChange={(event) => setReviewRating(Number(event.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((value) => (
                      <option key={value} value={value}>
                        {value.toLocaleString('ar-SA')} من ٥
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  ملاحظاتك (اختياري)
                  <Textarea
                    value={reviewComment}
                    maxLength={1000}
                    onChange={(event) => setReviewComment(event.target.value)}
                    placeholder="كيف كانت تجربتك مع هذا الطلب؟"
                  />
                </label>
                {reviewError && <p className="business-review-message" role="alert">{reviewError}</p>}
                {reviewSuccess && <p className="business-review-message" role="status">{reviewSuccess}</p>}
                <Button type="submit" disabled={reviewSubmitting}>
                  {reviewSubmitting ? 'جارٍ الإرسال...' : 'إرسال التقييم'}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
        
      </div>
    </DirectionProvider>
  )
}
