import { useCallback, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useBusinessRequestsApi, useBusinessRequestsPage } from '@/api/business-requests'
import { BusinessRequestsPagination } from '@/components/BusinessRequestsPagination'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { usePageTitle } from '@/hooks/use-page-title'
import { Navbar } from './shoppingCart/Navbar'

const textFields = [
  { name: 'title', maxLength: 120 },
  { name: 'product', maxLength: 120 },
  { name: 'delivery', maxLength: 160 },
  { name: 'location', maxLength: 160 },
] as const

function RequestOffers({ requestId }: { requestId: string }) {
  const { t, i18n } = useTranslation()
  const { listOffers } = useBusinessRequestsApi()
  const loadOffers = useCallback((page: number, signal: AbortSignal) =>
    listOffers(requestId, page, signal), [listOffers, requestId])
  const { state, load } = useBusinessRequestsPage(loadOffers)
  const formatNumber = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 })

  return (
    <div id={`request-offers-${requestId}`} className="grid gap-3 border-t pt-4">
      {state.status === 'loading' && <p role="status">{t('businessRequests.loadingOffers')}</p>}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert">{t('businessRequests.offersError')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => load()}>{t('businessRequests.retry')}</Button>
        </div>
      )}
      {state.status === 'ready' && (
        <>
          {state.result.data.length === 0 && <p role="status">{t('businessRequests.noOffers')}</p>}
          {state.result.data.length > 0 && (
            <ul className="grid gap-3">
              {state.result.data.map((offer) => (
                <li key={offer.id} className="grid gap-2 rounded-md border p-3">
                  <h4 className="font-semibold" dir="auto">{offer.producerName}</h4>
                  <p className="whitespace-pre-wrap break-words" dir="auto">{offer.details}</p>
                  <dl className="grid gap-1 text-sm">
                    <div className="flex flex-wrap gap-2">
                      <dt>{t('supplierDashboard.offerUnitPrice')}</dt>
                      <dd>{formatNumber.format(offer.unitPrice)} {t('supplierDashboard.currency')}</dd>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <dt>{t('supplierDashboard.offerDeliveryDays')}</dt>
                      <dd>{formatNumber.format(offer.deliveryDays)}</dd>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <dt>{t('supplierDashboard.offerDeliveryTime')}</dt>
                      <dd dir="ltr">{offer.deliveryTime}</dd>
                    </div>
                  </dl>
                  <p className="text-sm">{t(offer.providesDelivery
                    ? 'businessRequests.deliveryIncluded'
                    : 'businessRequests.deliveryNotIncluded')}</p>
                </li>
              ))}
            </ul>
          )}
          <BusinessRequestsPagination {...state.result.meta} onPageChange={load} />
        </>
      )}
    </div>
  )
}

export default function BusinessRequestsPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('ar') ? 'ar' : 'en'
  const formatNumber = new Intl.NumberFormat(language, { maximumFractionDigits: 2 })
  const { listRequests, publishRequest } = useBusinessRequestsApi()
  const { state, load } = useBusinessRequestsPage(listRequests)
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<'published' | 'publishError' | null>(null)
  usePageTitle(t('businessRequests.myRequests'))

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const form = event.currentTarget
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '').trim()

    setSubmitting(true)
    setFeedback(null)
    try {
      await publishRequest({
        title: value('title'),
        product: value('product'),
        description: value('description'),
        quantity: Number(data.get('quantity')),
        unitPrice: Number(data.get('unitPrice')),
        delivery: value('delivery'),
        location: value('location'),
      })
      form.reset()
      setFeedback('published')
      setExpandedRequest(null)
      load(1)
    } catch {
      setFeedback('publishError')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background" lang={language} dir={i18n.dir(language)}>
      <Navbar />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8">
        <h1 className="text-2xl font-bold">{t('businessRequests.myRequests')}</h1>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <section className="grid gap-4 rounded-xl border bg-card p-5" aria-labelledby="publish-request-title">
            <h2 id="publish-request-title" className="text-lg font-semibold">{t('businessRequests.publishTitle')}</h2>
            <form className="grid gap-4" onSubmit={submitRequest} aria-busy={submitting}>
              <FieldGroup>
                {textFields.map(({ name, maxLength }) => (
                  <Field key={name}>
                    <FieldLabel htmlFor={`request-${name}`}>{t(`businessRequests.fields.${name}`)}</FieldLabel>
                    <Input id={`request-${name}`} name={name} required maxLength={maxLength} dir="auto" disabled={submitting} />
                  </Field>
                ))}
                <Field>
                  <FieldLabel htmlFor="request-description">{t('businessRequests.fields.description')}</FieldLabel>
                  <Textarea id="request-description" name="description" rows={4} maxLength={2000} required dir="auto" disabled={submitting} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="request-quantity">{t('businessRequests.fields.quantity')}</FieldLabel>
                  <Input id="request-quantity" name="quantity" type="number" min="1" max="1000000" step="1" required disabled={submitting} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="request-unit-price">{t('businessRequests.fields.unitPrice')}</FieldLabel>
                  <Input id="request-unit-price" name="unitPrice" type="number" min="0.01" max="1000000" step="0.01" required disabled={submitting} />
                </Field>
              </FieldGroup>
              <Button type="submit" className="justify-self-start" disabled={submitting}>
                {t(submitting ? 'businessRequests.publishing' : 'businessRequests.publishTitle')}
              </Button>
              {feedback && <p role={feedback === 'published' ? 'status' : 'alert'}>{t(`businessRequests.${feedback}`)}</p>}
            </form>
          </section>

          <section className="grid gap-4 rounded-xl border bg-card p-5" aria-labelledby="posted-requests-title">
            <h2 id="posted-requests-title" className="text-lg font-semibold">{t('businessRequests.posted')}</h2>
            {state.status === 'loading' && <p role="status">{t('businessRequests.loading')}</p>}
            {state.status === 'error' && (
              <div className="flex flex-wrap items-center gap-3">
                <p role="alert">{t('businessRequests.loadError')}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => load()}>{t('businessRequests.retry')}</Button>
              </div>
            )}
            {state.status === 'ready' && (
              <>
                {state.result.data.length === 0 && <p role="status">{t('businessRequests.noPostedRequests')}</p>}
                {state.result.data.map((request) => {
                  const expanded = expandedRequest === request.id
                  return (
                    <article key={request.id} className="grid gap-3 rounded-lg border p-4">
                      <h3 className="font-semibold" dir="auto">{request.title[language]}</h3>
                      <p className="whitespace-pre-wrap break-words text-muted-foreground" dir="auto">{request.description[language]}</p>
                      <dl className="grid gap-1 text-sm">
                        <div className="flex flex-wrap gap-2">
                          <dt>{t('supplierDashboard.requestProduct')}</dt>
                          <dd dir="auto">{request.product[language]}</dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <dt>{t('supplierDashboard.requestQuantityLabel')}</dt>
                          <dd>{formatNumber.format(request.quantity)}</dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <dt>{t('supplierDashboard.deliveryWindow')}</dt>
                          <dd dir="auto">{request.delivery[language]}</dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <dt>{t('supplierDashboard.deliveryLocation')}</dt>
                          <dd dir="auto">{request.location[language]}</dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <dt>{t('supplierDashboard.targetUnitPrice')}</dt>
                          <dd>{formatNumber.format(request.unitPrice)} {t('supplierDashboard.currency')}</dd>
                        </div>
                      </dl>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="justify-self-start"
                        aria-expanded={expanded}
                        aria-controls={expanded ? `request-offers-${request.id}` : undefined}
                        onClick={() => setExpandedRequest(expanded ? null : request.id)}
                      >
                        {t(expanded ? 'businessRequests.hideOffers' : 'businessRequests.viewOffers')}
                      </Button>
                      {expanded && <RequestOffers requestId={request.id} />}
                    </article>
                  )
                })}
                <BusinessRequestsPagination {...state.result.meta} onPageChange={load} />
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
