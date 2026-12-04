import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useNotificationsApi } from '@/api/notifications'
import { RecentProductsSection } from '@/pages/supplier/dashboard/RecentProductsSection'
import { NotificationsPage } from '@/pages/supplier/notifications/NotificationsPage'
import { ChatPage } from '@/pages/supplier/chat/ChatPage'
import { ProductsPage } from '@/pages/supplier/products/ProductsPage'
import { OrdersPage } from '@/pages/supplier/orders/OrdersPage'
import BusinessRequestList from './orders/BussinessRequestsList'
import VerificationPage from './orders/VerificationPage'
import NominationSheet, {
  type BusinessNomination,
  type BusinessRequest,
} from '@/pages/supplier/orders/NominationSheet'
import SupplierHeader from './SuplierHeader'
import { AppShell } from '@/components/AppShell'
import {
  SidebarInset,
  SidebarProvider,
} from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { usePageTitle } from '@/hooks/use-page-title'
import { SupplierSidebar } from './SupplierSidebar'
import { SettingsPage } from './SettingsPage'
import ChartDashboard from './dashboard/ChartDashboard'
type SupplierWorkspacePageProps = {
  view: 'dashboard' | 'products' | 'orders' | 'notifications' | 'chat' | 'settings'
}

function getBusinessName(state: unknown) {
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

export function SupplierWorkspacePage({ view }: SupplierWorkspacePageProps) {
  const { t, i18n: translation } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { listNotifications } = useNotificationsApi()
  const [selectedRequest, setSelectedRequest] = useState<BusinessRequest | null>(null)
  const [nominations, setNominations] = useState<Map<string, BusinessNomination>>(() => new Map())
  const [showVerificationPage, setShowVerificationPage] = useState(false)
  const [unreadNotificationCount, setUnreadNotificationCount] = useState<number | null>(null)
  const [unreadNotificationCountError, setUnreadNotificationCountError] = useState(false)
  const language = translation.resolvedLanguage?.split('-')[0] ?? 'ar'
  const businessName = getBusinessName(location.state)

  const getUnreadNotificationCount = useCallback(async () => {
    const firstPage = await listNotifications(1, 50)
    let unreadCount = firstPage.data.filter((notification) => notification.readAt === null).length

    for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
      const nextPage = await listNotifications(page, firstPage.meta.limit)
      unreadCount += nextPage.data.filter((notification) => notification.readAt === null).length
    }

    return unreadCount
  }, [listNotifications])

  const refreshUnreadNotificationCount = useCallback(async () => {
    try {
      setUnreadNotificationCount(await getUnreadNotificationCount())
      setUnreadNotificationCountError(false)
    } catch {
      setUnreadNotificationCount(null)
      setUnreadNotificationCountError(true)
    }
  }, [getUnreadNotificationCount])

  useEffect(() => {
    let active = true

    getUnreadNotificationCount()
      .then((count) => {
        if (!active) return
        setUnreadNotificationCount(count)
        setUnreadNotificationCountError(false)
      })
      .catch(() => {
        if (!active) return
        setUnreadNotificationCount(null)
        setUnreadNotificationCountError(true)
      })

    return () => {
      active = false
    }
  }, [getUnreadNotificationCount])
 
  usePageTitle(t(
    view === 'products'
      ? 'supplierProducts.title'
      : view === 'orders'
        ? 'supplierOrders.title'
        : view === 'notifications'
          ? 'supplierNotifications.title'
          : view === 'chat'
            ? 'supplierChat.title'
            : view === 'settings'
              ? 'supplierSettings.title'
              : 'supplierDashboard.title',
  ))

  if (showVerificationPage) {
    return <VerificationPage onReturnHome={() => setShowVerificationPage(false)} />
  }

  function navigateTo(nextView: SupplierWorkspacePageProps['view']) {
    navigate(
      nextView === 'products'
        ? '/supplier/products'
        : nextView === 'orders'
          ? '/supplier/orders'
          : nextView === 'notifications'
            ? '/supplier/notifications'
            : nextView === 'chat'
              ? '/supplier/chat'
              : nextView === 'settings'
                ? '/supplier/settings'
                : '/supplier/dashboard',
      { state: { businessName } },
    )
  }

  return (
    <AppShell variant="supplier">
      <TooltipProvider>
        <SidebarProvider className="supplier-dashboard-layout" defaultOpen={false}>
         <SupplierSidebar navigateTo={navigateTo} view={view} />

          <SidebarInset className="supplier-dashboard-content">
            <SupplierHeader
              view={view}
              unreadNotificationCount={unreadNotificationCount}
              unreadNotificationCountError={unreadNotificationCountError}
            />

            <div className="dashboard-main">
              {view === 'notifications' ? (
                <NotificationsPage
                  unreadCount={unreadNotificationCount}
                  onNotificationsChanged={refreshUnreadNotificationCount}
                />
              ) : view === 'settings' ? (
                <SettingsPage businessName={businessName} />
              ) : view === 'chat' ? <ChatPage /> : view === 'products' ? <ProductsPage /> : view === 'orders' ? <OrdersPage /> : (
                <>
                  <header className="dashboard-welcome">
                    <div>
                      <p className="dashboard-eyebrow">{t('supplierDashboard.welcome')}</p>
                      <h1>{businessName || t('supplierDashboard.defaultBusinessName')}</h1>
                      <p>{t('supplierDashboard.subtitle')}</p>
                    </div>
                  </header>

                  <section
                    className={`dashboard-overview dashboard-overview-${language}`}
                    aria-label={t('supplierDashboard.overview')}
                  >
                   
                    <ChartDashboard view={view}/>
                    <RecentProductsSection onManageProducts={() => navigateTo('products')} />
                  </section>

                  <section className="dashboard-business-requests-section" aria-labelledby="business-requests-heading">
<BusinessRequestList onSelectRequest={setSelectedRequest} nominations={nominations} />
                  </section>
                  <NominationSheet
                    open={selectedRequest !== null}
                    selectedRequest={selectedRequest}
                    isSubmitted={selectedRequest !== null && nominations.has(selectedRequest.id)}
                    onOpenChange={(open) => {
                      if (!open) setSelectedRequest(null)
                    }}
                    onSubmit={(requestId, nomination) => {
                      setNominations((current) => new Map(current).set(requestId, nomination))
                      setSelectedRequest(null)
                      setShowVerificationPage(true)
                    }}
                  />
                </>
              )}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </AppShell>
  )
}
