import { useEffect, useState } from 'react'
import { PackageCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useBusinessRequestsApi, useBusinessRequestsPage, type BusinessRequest } from '@/api/business-requests'
import { BusinessRequestsPagination } from '@/components/BusinessRequestsPagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import NominationSheet from './NominationSheet'

export default function BusinessRequestList({ onNominationSent }: { onNominationSent: () => void }) {
  const { t, i18n } = useTranslation()
  const { listRequests, getRequest, sendOffer } = useBusinessRequestsApi()
  const { state, load } = useBusinessRequestsPage(listRequests)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<BusinessRequest | null>(null)
  const [detailFailed, setDetailFailed] = useState(false)
  const language = i18n.resolvedLanguage?.startsWith('ar') ? 'ar' : 'en'
  const formatQuantity = new Intl.NumberFormat(language)

  useEffect(() => {
    if (!selectedId) return
    const controller = new AbortController()
    getRequest(selectedId, controller.signal).then(
      (request) => {
        if (!controller.signal.aborted) setSelectedRequest(request)
      },
      () => {
        if (!controller.signal.aborted) {
          setDetailFailed(true)
          setSelectedId(null)
        }
      },
    )
    return () => controller.abort()
  }, [getRequest, selectedId])

  return (
    <section className="dashboard-business-requests-section" aria-labelledby="business-requests-heading">
      <header className="dashboard-section-heading">
        <div>
          <h2 id="business-requests-heading">{t('supplierDashboard.businessRequests')}</h2>
          <p>{t('supplierDashboard.businessRequestsDescription')}</p>
        </div>
      </header>

      {state.status === 'loading' && <p role="status">{t('businessRequests.loading')}</p>}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert">{t('businessRequests.loadError')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => load()}>
            {t('businessRequests.retry')}
          </Button>
        </div>
      )}
      {detailFailed && <p role="alert">{t('businessRequests.detailError')}</p>}
      {selectedId && !selectedRequest && <p role="status">{t('businessRequests.loadingDetails')}</p>}

      {state.status === 'ready' && (
        <>
          {state.result.data.length === 0 && <p role="status">{t('businessRequests.empty')}</p>}
          <div className="dashboard-business-requests">
            {state.result.data.map((request) => (
              <button
                className="business-request-card"
                key={request.id}
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setDetailFailed(false)
                  setSelectedId(request.id)
                }}
              >
                <span className="business-request-cover">
                  <PackageCheck aria-hidden="true" />
                  <span dir="auto">{request.business[language]}</span>
                </span>
                <span className="business-request-card-content">
                  <span className="business-request-card-heading">
                    <span className="business-request-title" dir="auto">{request.title[language]}</span>
                    <Badge variant="outline" dir="auto">{request.product[language]}</Badge>
                  </span>
                  <span className="business-request-description" dir="auto">{request.description[language]}</span>
                  <span className="business-request-summary">
                    <span>{t('supplierDashboard.requestQuantity', { count: formatQuantity.format(request.quantity) })}</span>
                    <span aria-hidden="true">·</span>
                    <span dir="auto">{request.delivery[language]}</span>
                  </span>
                  <span className="business-request-card-footer">
                    <span className="business-request-open">{t('supplierDashboard.viewRequest')}</span>
                    {request.hasSubmittedOffer && (
                      <Badge className="business-request-nominated" variant="secondary">
                        {t('supplierDashboard.nominationSent')}
                      </Badge>
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <BusinessRequestsPagination {...state.result.meta} onPageChange={load} />
        </>
      )}

      {selectedRequest && (
        <NominationSheet
          key={selectedRequest.id}
          selectedRequest={selectedRequest}
          onClose={() => {
            setSelectedRequest(null)
            setSelectedId(null)
          }}
          onSubmit={async (offer) => {
            await sendOffer(selectedRequest.id, offer)
            onNominationSent()
          }}
        />
      )}
    </section>
  )
}
