import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CircleCheck,
  CircleX,
  Clock3,
  FileText,
  MapPin,
  RefreshCw,
  Store,
  UsersRound,
  X,
} from 'lucide-react'
import { ApiRequestError } from '@/lib/api'
import {
  useVerificationsApi,
  type VerificationDecision,
  type VerificationDetail,
  type VerificationDocument,
  type VerificationStatus,
} from '@/api/verifications'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { usePageTitle } from '@/hooks/use-page-title'
import { AdminSummaryCards } from './AdminSummaryCards'
import './producer-verification-detail.css'

const REVIEW_REASON_MAX_LENGTH = 1000

interface ToastMessage {
  id: number
  message: string
  tone: 'success' | 'error'
}

function VerificationDocumentCard({
  title,
  document,
}: {
  title: string
  document: VerificationDocument
}) {
  const { t } = useTranslation()

  return (
    <article className="producer-verification-document">
      <div className="producer-verification-document-heading">
        <FileText aria-hidden="true" />
        <h3>{title}</h3>
      </div>
      <div className="producer-verification-document-content">
        <p className="producer-verification-file-name">{document.fileName}</p>
        <div className="producer-verification-document-actions">
          <a
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            href={document.dataUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('storeVerification.viewDocument')}
          </a>
          <a
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            href={document.dataUrl}
            download={document.fileName}
          >
            {t('storeVerification.downloadDocument')}
          </a>
        </div>
      </div>
    </article>
  )
}

export function ProducerVerificationDetailPage() {
  const { t, i18n } = useTranslation()
  const { applicationId } = useParams<{ applicationId: string }>()
  const language: 'ar' | 'en' =
    i18n.resolvedLanguage?.split('-')[0] === 'en' ? 'en' : 'ar'
  const locale = language === 'ar' ? 'ar-SA' : 'en-SA'
  const [application, setApplication] = useState<VerificationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [reviewStatus, setReviewStatus] =
    useState<VerificationDecision | null>(null)
  const [reason, setReason] = useState('')
  const [updating, setUpdating] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastId = useRef(0)
  const { getVerification, reviewVerification } = useVerificationsApi()

  const displayName = application
    ? application.producer.name[language] || application.producer.name.en
    : ''

  usePageTitle(
    application
      ? t('storeVerification.detail.pageTitle', { name: displayName })
      : t('storeVerification.detail.title'),
  )

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    [locale],
  )

  useEffect(() => {
    if (!applicationId) return

    let active = true

    getVerification(applicationId)
      .then((data) => {
        if (active) setApplication(data)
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
  }, [applicationId, getVerification, reloadKey])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  function showToast(message: string, tone: ToastMessage['tone'] = 'success') {
    toastId.current += 1
    setToast({ id: toastId.current, message, tone })
  }

  function openReview(status: VerificationDecision) {
    setReason('')
    setReviewStatus(status)
  }

  async function confirmReviewAction() {
    if (!application || !reviewStatus) return

    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      showToast(t('storeVerification.reasonRequired'), 'error')
      return
    }

    setUpdating(true)
    try {
      const result = await reviewVerification(application.id, {
        status: reviewStatus,
        reason: trimmedReason,
      })

      setApplication((previous) =>
        previous
          ? {
              ...previous,
              status: result.status,
              review: result.review,
            }
          : previous,
      )
      setReviewStatus(null)
      setReason('')
      showToast(
        t(
          reviewStatus === 'approved'
            ? 'storeVerification.approveSuccess'
            : 'storeVerification.rejectSuccess',
        ),
      )
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 409) {
        setReviewStatus(null)
        setReason('')
        setApplication(null)
        setLoading(true)
        setLoadError(false)
        setReloadKey((key) => key + 1)
        showToast(t('storeVerification.alreadyReviewed'), 'error')
      } else {
        showToast(t('storeVerification.updateError'), 'error')
      }
    } finally {
      setUpdating(false)
    }
  }

  function statusBadge(status: VerificationStatus) {
    const variant =
      status === 'rejected'
        ? 'destructive'
        : status === 'approved'
          ? 'secondary'
          : 'outline'

    return (
      <Badge variant={variant}>{t(`storeVerification.status.${status}`)}</Badge>
    )
  }

  function infoRows(items: [string, string | undefined][]) {
    return (
      <dl className="producer-verification-info-grid">
        {items.map(([label, value]) => (
          <div className="producer-verification-info-item" key={label}>
            <dt>{label}</dt>
            <dd>{value?.trim() || t('storeVerification.notProvided')}</dd>
          </div>
        ))}
      </dl>
    )
  }

  const summaryMetrics = [
    {
      label: t('storeVerification.detail.summary.status'),
      value: application
        ? t(`storeVerification.status.${application.status}`)
        : '—',
      icon:
        application?.status === 'approved'
          ? CircleCheck
          : application?.status === 'rejected'
            ? CircleX
            : Clock3,
    },
    {
      label: t('storeVerification.detail.summary.submitted'),
      value: application
        ? dateFormat.format(new Date(application.submittedAt))
        : '—',
      icon: CalendarDays,
    },
    {
      label: t('storeVerification.detail.summary.city'),
      value: application?.producer.city || '—',
      icon: MapPin,
    },
  ]

  return (
    <div className="producer-verification-page">
      <div className="producer-verification-content">
        <header className="producer-verification-header">
          <div>
            <p className="producer-verification-eyebrow">
              <Store aria-hidden="true" />
              {t('adminUsers.portalLabel')}
            </p>
            <h1>{displayName || t('storeVerification.detail.title')}</h1>
            <p className="producer-verification-description">
              {t('storeVerification.detail.description')}
            </p>
          </div>
          <div className="producer-verification-header-actions">
            <Link
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
              to="/admin/store-verification"
            >
              <ArrowLeft data-icon="inline-start" />
              {t('storeVerification.detail.back')}
            </Link>
            <Link
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
              to="/admin/users"
            >
              <UsersRound data-icon="inline-start" />
              {t('adminUsers.title')}
            </Link>
          </div>
        </header>

        <AdminSummaryCards
          ariaLabel={t('storeVerification.detail.summary.label')}
          loading={loading}
          metrics={summaryMetrics}
        />

        {loading ? (
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-64" />
            </CardHeader>
            <CardContent className="producer-verification-loading">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </CardContent>
          </Card>
        ) : loadError ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('storeVerification.detail.title')}</CardTitle>
              <CardDescription role="alert">
                {t('storeVerification.detail.loadError')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                type="button"
                variant="outline"
                size="sm"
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
        ) : !application ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('storeVerification.detail.title')}</CardTitle>
              <CardDescription>
                {t('storeVerification.detail.notFound')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                to="/admin/store-verification"
              >
                <ArrowLeft data-icon="inline-start" />
                {t('storeVerification.detail.back')}
              </Link>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="producer-verification-review-bar">
              <div>
                <span className="producer-verification-review-label">
                  {t('adminUsers.columns.status')}
                </span>
                {statusBadge(application.status)}
              </div>
              {application.status === 'pending' && (
                <div className="producer-verification-review-actions">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openReview('approved')}
                  >
                    <Check data-icon="inline-start" />
                    {t('storeVerification.approve')}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => openReview('rejected')}
                  >
                    <X data-icon="inline-start" />
                    {t('storeVerification.reject')}
                  </Button>
                </div>
              )}
            </div>

            <div className="producer-verification-main-grid">
              <div className="producer-verification-primary-column">
                <Card>
                  <CardHeader>
                    <CardTitle>{t('storeVerification.detail.producer')}</CardTitle>
                    <CardDescription>
                      {t('storeVerification.detail.producerDescription')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {infoRows([
                      [
                        t('storeVerification.detail.producerName'),
                        displayName,
                      ],
                      [t('common.city'), application.producer.city],
                    ])}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t('storeVerification.detail.authorization')}
                    </CardTitle>
                    <CardDescription>
                      {t('storeVerification.detail.authorizationDescription')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="producer-verification-documents">
                    {infoRows([
                      [
                        t('storeVerification.authorizationType'),
                        application.details.authorizationType,
                      ],
                      [
                        t('storeVerification.authorizationNumber'),
                        application.details.authorizationNumber,
                      ],
                      [
                        t('storeVerification.authorizationExpiry'),
                        application.details.authorizationExpiry,
                      ],
                    ])}
                    <VerificationDocumentCard
                      title={t('storeVerification.detail.authorizationDocument')}
                      document={application.details.authorizationDocument}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t('storeVerification.detail.healthCertificate')}
                    </CardTitle>
                    <CardDescription>
                      {t(
                        'storeVerification.detail.healthCertificateDescription',
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="producer-verification-documents">
                    {infoRows([
                      [
                        t('storeVerification.healthCertificateNumber'),
                        application.details.healthCertificateNumber,
                      ],
                      [
                        t('storeVerification.healthCertificateExpiry'),
                        application.details.healthCertificateExpiry,
                      ],
                    ])}
                    <VerificationDocumentCard
                      title={t(
                        'storeVerification.detail.healthCertificateDocument',
                      )}
                      document={application.details.healthCertificateDocument}
                    />
                  </CardContent>
                </Card>
              </div>

              <div className="producer-verification-secondary-column">
                <Card>
                  <CardHeader>
                    <CardTitle>{t('storeVerification.detail.review')}</CardTitle>
                    <CardDescription>
                      {t('storeVerification.detail.reviewDescription')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {application.review ? (
                      infoRows([
                        [
                          t('storeVerification.detail.reviewedAt'),
                          dateFormat.format(
                            new Date(application.review.reviewedAt),
                          ),
                        ],
                        [
                          t('storeVerification.detail.reviewReason'),
                          application.review.reason,
                        ],
                      ])
                    ) : (
                      <p className="producer-verification-muted">
                        {t('storeVerification.detail.noReview')}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>

      <AlertDialog
        open={reviewStatus !== null}
        onOpenChange={(open) => {
          if (!open && !updating) {
            setReviewStatus(null)
            setReason('')
          }
        }}
      >
        {reviewStatus && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t(
                  reviewStatus === 'approved'
                    ? 'storeVerification.confirm.approveTitle'
                    : 'storeVerification.confirm.rejectTitle',
                )}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t(
                  reviewStatus === 'approved'
                    ? 'storeVerification.confirm.approveDescription'
                    : 'storeVerification.confirm.rejectDescription',
                  { name: displayName },
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="producer-verification-reason">
              <label htmlFor="producer-verification-reason">
                {t('storeVerification.reasonLabel')}
              </label>
              <Textarea
                id="producer-verification-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t('storeVerification.reasonPlaceholder')}
                maxLength={REVIEW_REASON_MAX_LENGTH}
                disabled={updating}
              />
              <p>{reason.length}/{REVIEW_REASON_MAX_LENGTH}</p>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={updating}>
                {t('adminUsers.cancel')}
              </AlertDialogCancel>
              <AlertDialogAction
                variant={
                  reviewStatus === 'rejected' ? 'destructive' : 'default'
                }
                disabled={updating || !reason.trim()}
                onClick={(event) => {
                  event.preventDefault()
                  void confirmReviewAction()
                }}
              >
                {updating
                  ? t('storeVerification.processing')
                  : reviewStatus === 'approved'
                    ? t('storeVerification.approve')
                    : t('storeVerification.reject')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>

      {toast && (
        <div
          key={toast.id}
          className={`producer-verification-toast producer-verification-toast--${toast.tone}`}
          role={toast.tone === 'error' ? 'alert' : 'status'}
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}
