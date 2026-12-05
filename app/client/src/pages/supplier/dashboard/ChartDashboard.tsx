import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Badge } from "@/components/ui/badge"
import { CircleDollarSign, ShoppingBag, Target } from "lucide-react"
import { useTranslation } from "react-i18next"
import { BarChart, CartesianGrid, XAxis, Bar } from "recharts"
import { usePageTitle } from '@/hooks/use-page-title'
import { useEffect, useState } from 'react'
import { useDashboardsApi, type ProducerDashboard } from '@/api/dashboards'


type ChartDashboard = {
  view: 'dashboard' | 'products' | 'orders'
}
export default function ChartDashboard({view}: ChartDashboard){
  const { getProducerDashboard } = useDashboardsApi()
  const [dashboard, setDashboard] = useState<ProducerDashboard | null>(null)
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  useEffect(() => {
    let active = true
    getProducerDashboard()
      .then((data) => { if (active) { setDashboard(data); setStatus('ready') } })
      .catch(() => { if (active) { setDashboard(null); setStatus('error') } })
    return () => { active = false }
  }, [getProducerDashboard])
  const completedOrders = dashboard?.completedOrdersThisMonth ?? 0
    const { t, i18n: translation } = useTranslation()
      const language = translation.resolvedLanguage?.split('-')[0] ?? 'ar'

    const monthlyRevenueAmount = dashboard?.monthlyRevenue ?? 0
  const monthlyTargetAmount = dashboard?.monthlyTarget ?? 0
  const revenue = new Intl.NumberFormat(language === 'ar' ? 'ar-SA' : 'en-SA', {
    style: 'currency',
    currency: 'SAR',
    maximumFractionDigits: 0,
  }).format(monthlyRevenueAmount)
  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(language === 'ar' ? 'ar-SA' : 'en-SA', {
      maximumFractionDigits: 0,
    }).format(amount)
  const targetProgress = monthlyTargetAmount > 0
    ? Math.min(Math.round((monthlyRevenueAmount / monthlyTargetAmount) * 100), 100)
    : 0
  const targetRemaining = Math.max(monthlyTargetAmount - monthlyRevenueAmount, 0)
  const currentMonth = new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-SA', {
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  usePageTitle(t(
    view === 'products'
      ? 'supplierProducts.title'
      : view === 'orders'
        ? 'supplierOrders.title'
        : 'supplierDashboard.title',
  ))
  const sales = (dashboard?.salesByDay ?? []).map(({ date, amount }) => ({
    label: new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-SA', {
      weekday: 'short',
    }).format(new Date(`${date}T12:00:00Z`)),
    sales: amount,
  }))
  const salesChartConfig = {
    sales: {
      label: t('supplierDashboard.salesOverview'),
      color: 'var(--primary)',
    },
  } satisfies ChartConfig
  const performanceMetrics = [
    {
      label: t('supplierDashboard.totalRevenue'),
      value: revenue,
      note: t('supplierDashboard.totalRevenueNote'),
      icon: CircleDollarSign,
    },
    {
      label: t('supplierDashboard.totalOrders'),
      value: formatMoney(completedOrders),
      note: t('supplierDashboard.totalOrdersNote'),
      icon: ShoppingBag,
    },
    {
      label: t('supplierDashboard.monthlyTarget'),
      value: `${formatMoney(monthlyTargetAmount)} ${t('supplierDashboard.currency')}`,
      note: t('supplierDashboard.monthlyTargetNote', {
        percent: targetProgress,
        remaining: `${formatMoney(targetRemaining)} ${t('supplierDashboard.currency')}`,
      }),
      icon: Target,
      progress: targetProgress,
    },
  ]
    return(
      <>
        {status === 'loading' && (
          <p className="dashboard-status" role="status">
            {t('supplierDashboard.loadingDashboard', { defaultValue: 'جارٍ تحميل لوحة التحكم...' })}
          </p>
        )}
        {status === 'error' && (
          <p className="dashboard-status" role="alert">
            {t('supplierDashboard.loadError', { defaultValue: 'تعذر تحميل لوحة التحكم. حاول تحديث الصفحة.' })}
          </p>
        )}
        {status !== 'error' && (
             <Card className="dashboard-chart-card">
                      <CardHeader>
                        <CardTitle>{t('supplierDashboard.salesOverview')}</CardTitle>
                        <CardDescription>{currentMonth}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="chart-total">
                          <span>{revenue}</span>
                          <Badge variant="secondary">{t('supplierDashboard.revenueChange')}</Badge>
                        </div>
                        <div className={`dashboard-chart-layout dashboard-chart-layout-${language}`}>
                          <ChartContainer
                            className="dashboard-chart"
                            role="img"
                            aria-label={t('supplierDashboard.salesChartLabel')}
                            config={salesChartConfig}
                          >
                            <BarChart accessibilityLayer data={sales}>
                              <CartesianGrid vertical={false} />
                              <XAxis
                                dataKey="label"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                              />
                              <ChartTooltip
                                cursor={false}
                                content={
                                  <ChartTooltipContent
                                    indicator="dashed"
                                    formatter={(value) =>
                                      `${formatMoney(Number(value))} ${t('supplierDashboard.currency')}`
                                    }
                                  />
                                }
                              />
                              <Bar dataKey="sales" fill="var(--color-sales)" radius={4} />
                            </BarChart>
                          </ChartContainer>
                          <section
                            className="dashboard-performance-metrics"
                            aria-label={t('supplierDashboard.performanceMetrics')}
                          >
                            {performanceMetrics.map(({ label, value, note, icon: Icon, progress }) => (
                              <div className="dashboard-performance-metric" key={label}>
                                <Icon aria-hidden="true" />
                                <div className="performance-metric-copy">
                                  <span className="performance-metric-label">{label}</span>
                                  <strong className="performance-metric-value">{value}</strong>
                                  <span className="performance-metric-note">{note}</span>
                                  {progress !== undefined && (
                                    <div
                                      className="target-progress"
                                      role="progressbar"
                                      aria-label={label}
                                      aria-valuemin={0}
                                      aria-valuemax={100}
                                      aria-valuenow={progress}
                                    >
                                      <span style={{ width: `${progress}%` }} />
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </section>
                        </div>
                      </CardContent>
                    </Card>
        )}
      </>
    )
}
