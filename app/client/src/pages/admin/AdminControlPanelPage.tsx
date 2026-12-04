import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BadgeDollarSign,
  CircleCheck,
  RefreshCw,
  ShoppingBag,
  Store,
  TriangleAlert,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDashboardsApi, type AdminDashboard } from '@/api/dashboards'
import type { OrderStatus } from '@/api/orders'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usePageTitle } from '@/hooks/use-page-title'
import './control-panel.css'

const orderStatusKeys = [
  'placed',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'rejected',
  'cancelled',
] as const satisfies readonly OrderStatus[]

const orderStatusLabelKeys: Record<OrderStatus, string> = {
  placed: 'pending',
  accepted: 'accepted',
  rejected: 'rejected',
  preparing: 'preparing',
  ready: 'ready',
  completed: 'completed',
  cancelled: 'cancelled',
}

type Metric = {
  label: string
  value: string
  icon: LucideIcon
}

type StatusDatum = {
  status: string
  count: number
}

function StatusChart({
  title,
  description,
  data,
  locale,
  language,
  countLabel,
}: {
  title: string
  description: string
  data: StatusDatum[]
  locale: string
  language: 'ar' | 'en'
  countLabel: string
}) {
  const numberFormat = new Intl.NumberFormat(locale)
  const chartConfig = {
    count: {
      label: countLabel,
      color: 'var(--primary)',
    },
  } satisfies ChartConfig

  return (
    <Card className="admin-control-panel-chart-card">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer
          className="admin-control-panel-chart"
          config={chartConfig}
          role="img"
          aria-label={title}
          initialDimension={{ width: 420, height: 230 }}
        >
          <BarChart
            accessibilityLayer
            data={data}
            layout="vertical"
            margin={{
              left: language === 'en' ? 8 : 0,
              right: language === 'ar' ? 8 : 0,
            }}
          >
            <CartesianGrid horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => numberFormat.format(value)}
            />
            <YAxis
              type="category"
              dataKey="status"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={language === 'ar' ? 108 : 100}
              orientation={language === 'ar' ? 'right' : 'left'}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  formatter={(value) => numberFormat.format(Number(value))}
                />
              }
            />
            <Bar
              dataKey="count"
              fill="var(--color-count)"
              radius={language === 'ar' ? [4, 0, 0, 4] : [0, 4, 4, 0]}
              maxBarSize={24}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function DashboardLoading() {
  return (
    <>
      <div className="admin-control-panel-metrics" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton className="admin-control-panel-stat-skeleton" key={index} />
        ))}
      </div>
      <div className="admin-control-panel-charts" aria-hidden="true">
        {Array.from({ length: 2 }, (_, index) => (
          <Skeleton className="admin-control-panel-chart-skeleton" key={index} />
        ))}
      </div>
      <Skeleton className="admin-control-panel-table-skeleton" aria-hidden="true" />
    </>
  )
}

// This page loads one real admin dashboard payload instead of aggregating the
// admin users, supplier orders, and customer-service mocks in the browser.
export function AdminControlPanelPage() {
  const { t, i18n } = useTranslation()
  const language: 'ar' | 'en' =
    i18n.resolvedLanguage?.split('-')[0] === 'en' ? 'en' : 'ar'
  const locale = language === 'ar' ? 'ar-SA' : 'en-SA'
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const { getAdminDashboard } = useDashboardsApi()

  usePageTitle(t('adminControlPanel.title'))

  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
    [locale],
  )
  const currencyFormat = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'SAR',
        maximumFractionDigits: 0,
      }),
    [locale],
  )

  useEffect(() => {
    let active = true

    getAdminDashboard()
      .then((data) => {
        if (active) setDashboard(data)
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
  }, [getAdminDashboard, reloadKey])

  const metrics: Metric[] = [
    {
      label: t('adminControlPanel.stats.totalAccounts'),
      value: numberFormat.format(dashboard?.totalAccounts ?? 0),
      icon: UsersRound,
    },
    {
      label: t('adminControlPanel.stats.verifiedStores'),
      value: numberFormat.format(dashboard?.approvedProducers ?? 0),
      icon: CircleCheck,
    },
    {
      label: t('adminControlPanel.stats.pendingVerifications'),
      value: numberFormat.format(dashboard?.pendingVerificationApplications ?? 0),
      icon: TriangleAlert,
    },
    {
      label: t('adminControlPanel.stats.totalOrders'),
      value: numberFormat.format(dashboard?.totalOrders ?? 0),
      icon: ShoppingBag,
    },
  ]

  const userStatusData: StatusDatum[] = [
    {
      status: t('adminUsers.status.active'),
      count: dashboard?.accountCountsByStatus.active ?? 0,
    },
    {
      status: t('adminUsers.status.banned'),
      count: dashboard?.accountCountsByStatus.suspended ?? 0,
    },
  ]

  const orderStatusData: StatusDatum[] = orderStatusKeys.map((status) => ({
    status: t(`supplierOrders.status.${orderStatusLabelKeys[status]}`),
    count: dashboard?.orderCountsByStatus[status] ?? 0,
  }))

  const recentStores = dashboard?.recentStores ?? []
  const recentOrders = dashboard?.recentOrders ?? []

  const renderDashboardContent = (): ReactNode => {
    if (loading) return <DashboardLoading />

    if (loadError) {
      return (
        <Card>
          <CardContent className="admin-control-panel-error">
            <p role="alert">{t('adminControlPanel.loadError')}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setLoading(true)
                setLoadError(false)
                setReloadKey((key) => key + 1)
              }}
            >
              <RefreshCw data-icon="inline-start" />
              {t('adminUsers.retry')}
            </Button>
          </CardContent>
        </Card>
      )
    }

    return (
      <>
        <section
          className="admin-control-panel-metrics"
          aria-label={t('adminControlPanel.overview')}
        >
          {metrics.map(({ label, value, icon: Icon }) => (
            <Card className="admin-control-panel-stat" key={label}>
              <CardHeader className="admin-control-panel-stat-header">
                <CardTitle className="admin-control-panel-stat-label">
                  {label}
                </CardTitle>
                <Icon className="admin-control-panel-stat-icon" aria-hidden="true" />
              </CardHeader>
              <CardContent className="admin-control-panel-stat-value">
                {value}
              </CardContent>
            </Card>
          ))}
        </section>

        <section
          className="admin-control-panel-charts"
          aria-label={t('adminControlPanel.analytics')}
        >
          <StatusChart
            title={t('adminControlPanel.userAnalytics')}
            description={t('adminControlPanel.userAnalyticsDescription')}
            data={userStatusData}
            locale={locale}
            language={language}
            countLabel={t('adminControlPanel.chartCount')}
          />
          <StatusChart
            title={t('adminControlPanel.orderAnalytics')}
            description={t('adminControlPanel.orderAnalyticsDescription')}
            data={orderStatusData}
            locale={locale}
            language={language}
            countLabel={t('adminControlPanel.chartCount')}
          />
        </section>

        <section aria-labelledby="admin-recent-stores-heading">
          <Card className="admin-control-panel-stores">
            <CardHeader className="admin-control-panel-stores-header">
              <div>
                <CardTitle id="admin-recent-stores-heading">
                  {t('adminControlPanel.recentStores')}
                </CardTitle>
                <CardDescription>
                  {t('adminControlPanel.recentStoresDescription')}
                </CardDescription>
              </div>
              <CardAction className="admin-control-panel-completed-value">
                <BadgeDollarSign aria-hidden="true" />
                <span>{currencyFormat.format(dashboard?.completedOrderValue ?? 0)}</span>
                <small>{t('adminControlPanel.completedOrderValue')}</small>
              </CardAction>
            </CardHeader>
            <CardContent className="admin-control-panel-stores-content">
              {recentStores.length === 0 ? (
                <p className="admin-control-panel-empty">
                  {t('adminControlPanel.emptyStores')}
                </p>
              ) : (
                <Table className="admin-control-panel-table">
                  <TableCaption className="sr-only">
                    {t('adminControlPanel.recentStores')}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('adminControlPanel.columns.name')}</TableHead>
                      <TableHead>{t('adminControlPanel.columns.type')}</TableHead>
                      <TableHead>{t('adminControlPanel.columns.registered')}</TableHead>
                      <TableHead>{t('adminControlPanel.columns.status')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentStores.map((store) => (
                      <TableRow key={store.id}>
                        <TableCell className="admin-control-panel-store-name">
                          {store.businessName ?? '—'}
                        </TableCell>
                        <TableCell>
                          {t(
                            `adminUsers.roles.${
                              store.role === 'producer' ? 'supplier' : 'cafe'
                            }`,
                          )}
                        </TableCell>
                        <TableCell>
                          {dateFormat.format(new Date(store.createdAt))}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              store.status === 'suspended' ? 'destructive' : 'secondary'
                            }
                          >
                            {t(
                              store.status === 'suspended'
                                ? 'adminUsers.status.banned'
                                : 'adminUsers.status.active',
                            )}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="admin-recent-orders-heading">
          <Card className="admin-control-panel-stores">
            <CardHeader className="admin-control-panel-stores-header">
              <div>
                <CardTitle id="admin-recent-orders-heading">
                  {t('adminControlPanel.recentOrders')}
                </CardTitle>
                <CardDescription>
                  {t('adminControlPanel.recentOrdersDescription')}
                </CardDescription>
              </div>
              <CardAction className="admin-control-panel-order-total">
                <ShoppingBag aria-hidden="true" />
                <span>{numberFormat.format(dashboard?.totalOrders ?? 0)}</span>
                <small>{t('adminControlPanel.stats.totalOrders')}</small>
              </CardAction>
            </CardHeader>
            <CardContent className="admin-control-panel-stores-content">
              {recentOrders.length === 0 ? (
                <p className="admin-control-panel-empty">
                  {t('adminControlPanel.emptyOrders')}
                </p>
              ) : (
                <Table className="admin-control-panel-table">
                  <TableCaption className="sr-only">
                    {t('adminControlPanel.recentOrders')}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('adminControlPanel.orderColumns.id')}</TableHead>
                      <TableHead>{t('adminControlPanel.orderColumns.buyer')}</TableHead>
                      <TableHead>{t('adminControlPanel.orderColumns.createdAt')}</TableHead>
                      <TableHead>{t('adminControlPanel.orderColumns.total')}</TableHead>
                      <TableHead>{t('adminControlPanel.orderColumns.status')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="admin-control-panel-store-name">
                          {order.id}
                        </TableCell>
                        <TableCell>{order.cafeName ?? '—'}</TableCell>
                        <TableCell>
                          {dateFormat.format(new Date(order.createdAt))}
                        </TableCell>
                        <TableCell>
                          {currencyFormat.format(order.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              order.status === 'rejected' || order.status === 'cancelled'
                                ? 'destructive'
                                : order.status === 'completed'
                                  ? 'secondary'
                                  : 'outline'
                            }
                          >
                            {t(
                              `supplierOrders.status.${orderStatusLabelKeys[order.status]}`,
                            )}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </section>
      </>
    )
  }

  return (
    <div className="admin-control-panel-page">
      <div className="admin-control-panel-content">
        <header className="admin-control-panel-heading">
          <div>
            <p className="admin-control-panel-eyebrow">
              <Store aria-hidden="true" />
              {t('adminControlPanel.portalLabel')}
            </p>
            <h1>{t('adminControlPanel.title')}</h1>
            <p className="admin-control-panel-description">
              {t('adminControlPanel.description')}
            </p>
          </div>
        </header>
        {renderDashboardContent()}
      </div>
    </div>
  )
}
