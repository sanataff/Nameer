import { useState } from 'react'
import { useClerk } from '@clerk/react-router'
import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { Button } from '@/components/ui/button'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AdminSidebar } from '@/pages/admin/AdminSidebar'
import './admin-layout.css'

export function AdminLayout() {
  const { t, i18n } = useTranslation()
  const { signOut } = useClerk()
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const language = i18n.resolvedLanguage?.split('-')[0] ?? 'ar'

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(false)

    try {
      await signOut({ redirectUrl: '/login' })
    } catch {
      setSignOutError(true)
      setSigningOut(false)
    }
  }

  return (
    <div className="admin-dashboard-page">
      <TooltipProvider>
        <SidebarProvider
          className="admin-workspace-layout"
          defaultOpen={false}
        >
          <AdminSidebar />
          <SidebarInset className="admin-workspace-inset">
            <header className="admin-workspace-header">
              <div className="admin-workspace-heading">
                <SidebarTrigger aria-label={t('adminControlPanel.toggleNavigation')} />
                <span>{t('adminControlPanel.portalLabel')}</span>
              </div>
              <div className="admin-workspace-actions">
                {signOutError && (
                  <p className="admin-workspace-signout-error" role="alert">
                    {t('adminControlPanel.signOutError')}
                  </p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                >
                  <LogOut data-icon="inline-start" aria-hidden="true" />
                  {signingOut
                    ? t('adminControlPanel.signingOut')
                    : t('adminControlPanel.signOut')}
                </Button>
                <LanguageSwitcher />
              </div>
            </header>
            <div className="admin-workspace-route" dir={language === 'ar' ? 'rtl' : 'ltr'}>
              <Outlet />
            </div>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </div>
  )
}
