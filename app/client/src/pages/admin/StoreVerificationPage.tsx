import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Check,
  CircleCheck,
  CircleX,
  Clock3,
  Eye,
  Headset,
  RefreshCw,
  Search,
  Store,
  UsersRound,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import { ApiRequestError } from '@/lib/api'
import {
  useVerificationsApi,
  type VerificationDecision,
  type VerificationStatus,
  type VerificationSummary,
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
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { usePageTitle } from '@/hooks/use-page-title'
import { AdminSummaryCards } from './AdminSummaryCards'
import './store-verification.css'

type VerificationFilter = 'all' | VerificationStatus

interface ToastMessage {
  id: number
  message: string
  tone: 'success' | 'error'
}

const REVIEW_REASON_MAX_LENGTH = 1000

export function StoreVerificationPage() {
  const { t, i18n } = useTranslation()
  const language: 'ar' | 'en' =
    i18n.resolvedLanguage?.split('-')[0] === 'en' ? 'en' : 'ar'
  const locale = language === 'ar' ? 'ar-SA' : 'en-SA'
  const [applications, setApplications] = useState<VerificationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<VerificationFilter>('all')
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [reviewAction, setReviewAction] = useState<{
    application: VerificationSummary
    status: VerificationDecision
  } | null>(null)
  const [reason, setReason] = useState('')
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastId = useRef(0)
  const { listAllVerifications, reviewVerification } = useVerificationsApi()

  usePageTitle(t('storeVerification.title'))

  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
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
    let active = true

    listAllVerifications()
      .then((data) => {
        if (active) setApplications(data)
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
  }, [listAllVerifications, reloadKey])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  function showToast(message: string, tone: ToastMessage['tone'] = 'success') {
    toastId.current += 1
    setToast({ id: toastId.current, message, tone })
  }

  const counts = useMemo(
    () => ({
      all: applications.length,
      pending: applications.filter((application) => application.status === 'pending')
        .length,
      approved: applications.filter(
        (application) => application.status === 'approved',
      ).length,
      rejected: applications.filter(
        (application) => application.status === 'rejected',
      ).length,
    }),
    [applications],
  )

  const filteredApplications = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()

    return applications.filter((application) => {
      if (filter !== 'all' && application.status !== filter) return false
      if (!needle) return true

      return [
        application.producer.name.en,
        application.producer.name.ar,
        application.producer.city,
      ]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle)
    })
  }, [applications, filter, query])

  function openReview(
    application: VerificationSummary,
    status: VerificationDecision,
  ) {
    setReason('')
    setReviewAction({ application, status })
  }

  async function confirmReviewAction() {
    if (!reviewAction) return

    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      showToast(t('storeVerification.reasonRequired'), 'error')
      return
    }

    const { application, status } = reviewAction
    setReviewingId(application.id)

    try {
      const result = await reviewVerification(application.id, {
        status,
        reason: trimmedReason,
      })

      setApplications((previous) =>
        previous.map((item) =>
          item.id === application.id ? { ...item, status: result.status } : item,
        ),
      )
      setReviewAction(null)
      setReason('')
      showToast(
        t(
          status === 'approved'
            ? 'storeVerification.approveSuccess'
            : 'storeVerification.rejectSuccess',
        ),
      )
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 409) {
        setReviewAction(null)
        setReason('')
        setLoading(true)
        setReloadKey((key) => key + 1)
        showToast(t('storeVerification.alreadyReviewed'), 'error')
      } else {
        showToast(t('storeVerification.updateError'), 'error')
      }
    } finally {
      setReviewingId(null)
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

  const summaryMetrics = [
    {
      label: t('storeVerification.summary.total'),
      value: numberFormat.format(counts.all),
      icon: UsersRound,
    },
    {
      label: t('storeVerification.summary.approved'),
      value: numberFormat.format(counts.approved),
      icon: CircleCheck,
    },
    {
      label: t('storeVerification.summary.pending'),
      value: numberFormat.format(counts.pending),
      icon: Clock3,
    },
    {
      label: t('storeVerification.summary.rejected'),
      value: numberFormat.format(counts.rejected),
      icon: CircleX,
    },
  ]

  return (
    <div className="store-verification-page">
      <div className="store-verification-content">
        <header className="store-verification-header">
          <div className="store-verification-heading">
            <p className="store-verification-eyebrow">
              <Store aria-hidden="true" />
              {t('adminUsers.portalLabel')}
            </p>
            <h1>{t('storeVerification.title')}</h1>
            <p className="store-verification-description">
              {t('storeVerification.description')}
            </p>
          </div>
          <div className="store-verification-header-actions">
            <Link
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
              to="/admin/users"
            >
              <UsersRound data-icon="inline-start" />
              {t('adminUsers.title')}
            </Link>
            <Link
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
              to="/admin/customer-service"
            >
              <Headset data-icon="inline-start" />
              {t('customerService.title')}
            </Link>
          </div>
        </header>

        <AdminSummaryCards
          ariaLabel={t('storeVerification.summary.label')}
          loading={loading}
          metrics={summaryMetrics}
        />

        <section
          className="store-verification-toolbar"
          aria-label={t('storeVerification.filtersLabel')}
        >
          <label className="store-verification-search">
            <Search aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('storeVerification.searchPlaceholder')}
              aria-label={t('storeVerification.searchPlaceholder')}
            />
          </label>

          <ToggleGroup
            aria-label={t('storeVerification.filtersLabel')}
            className="store-verification-filters"
            value={[filter]}
            variant="outline"
            size="sm"
            spacing={0}
            onValueChange={(values) => {
              const value = values[0]
              if (
                value === 'all' ||
                value === 'pending' ||
                value === 'approved' ||
                value === 'rejected'
              ) {
                setFilter(value)
              }
            }}
          >
            {(['all', 'pending', 'approved', 'rejected'] as const).map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {t(`storeVerification.filters.${value}`)}
                <span className="store-verification-filter-count">
                  {numberFormat.format(counts[value])}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </section>

        <section
          className="store-verification-panel"
          aria-label={t('storeVerification.title')}
        >
          <Table className="store-verification-table">
            <TableHeader>
              <TableRow>
                <TableHead>{t('storeVerification.columns.name')}</TableHead>
                <TableHead>{t('storeVerification.columns.city')}</TableHead>
                <TableHead>{t('storeVerification.columns.submitted')}</TableHead>
                <TableHead>{t('adminUsers.columns.status')}</TableHead>
                <TableHead className="store-verification-actions-heading">
                  <span className="sr-only">
                    {t('storeVerification.columns.actions')}
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading &&
                Array.from({ length: 3 }, (_, index) => (
                  <TableRow key={`loading-${index}`}>
                    {Array.from({ length: 5 }, (_, cellIndex) => (
                      <TableCell key={`loading-${index}-${cellIndex}`}>
                        <Skeleton className="h-5 w-20" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {!loading && loadError && (
                <TableRow>
                  <TableCell className="store-verification-message" colSpan={5}>
                    <p role="alert">{t('storeVerification.loadError')}</p>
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
                  </TableCell>
                </TableRow>
              )}
              {!loading && !loadError && filteredApplications.length === 0 && (
                <TableRow>
                  <TableCell className="store-verification-message" colSpan={5}>
                    {t('storeVerification.empty')}
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                !loadError &&
                filteredApplications.map((application) => {
                  const displayName =
                    application.producer.name[language] ||
                    application.producer.name.en

                  return (
                    <TableRow key={application.id}>
                      <TableCell className="store-verification-name">
                        {displayName}
                      </TableCell>
                      <TableCell>{application.producer.city || '—'}</TableCell>
                      <TableCell>
                        {dateFormat.format(new Date(application.submittedAt))}
                      </TableCell>
                      <TableCell>{statusBadge(application.status)}</TableCell>
                      <TableCell>
                        <div className="store-verification-actions">
                          <Link
                            className={buttonVariants({
                              variant: 'outline',
                              size: 'sm',
                            })}
                            to={`/admin/store-verification/${encodeURIComponent(application.id)}`}
                            aria-label={t(
                              'storeVerification.viewApplicationForUser',
                              { name: displayName },
                            )}
                          >
                            <Eye data-icon="inline-start" />
                            {t('storeVerification.viewApplication')}
                          </Link>
                          {application.status === 'pending' && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={reviewingId === application.id}
                                aria-label={t('storeVerification.approveUser', {
                                  name: displayName,
                                })}
                                onClick={() =>
                                  openReview(application, 'approved')
                                }
                              >
                                <Check data-icon="inline-start" />
                                {t('storeVerification.approve')}
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={reviewingId === application.id}
                                aria-label={t('storeVerification.rejectUser', {
                                  name: displayName,
                                })}
                                onClick={() =>
                                  openReview(application, 'rejected')
                                }
                              >
                                <X data-icon="inline-start" />
                                {t('storeVerification.reject')}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
            </TableBody>
          </Table>
        </section>
      </div>

      <AlertDialog
        open={reviewAction !== null}
        onOpenChange={(open) => {
          if (!open && reviewingId === null) {
            setReviewAction(null)
            setReason('')
          }
        }}
      >
        {reviewAction && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t(
                  reviewAction.status === 'approved'
                    ? 'storeVerification.confirm.approveTitle'
                    : 'storeVerification.confirm.rejectTitle',
                )}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t(
                  reviewAction.status === 'approved'
                    ? 'storeVerification.confirm.approveDescription'
                    : 'storeVerification.confirm.rejectDescription',
                  {
                    name:
                      reviewAction.application.producer.name[language] ||
                      reviewAction.application.producer.name.en,
                  },
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="store-verification-reason">
              <label htmlFor="store-verification-reason">
                {t('storeVerification.reasonLabel')}
              </label>
              <Textarea
                id="store-verification-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t('storeVerification.reasonPlaceholder')}
                maxLength={REVIEW_REASON_MAX_LENGTH}
                disabled={reviewingId !== null}
              />
              <p>{reason.length}/{REVIEW_REASON_MAX_LENGTH}</p>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={reviewingId !== null}>
                {t('adminUsers.cancel')}
              </AlertDialogCancel>
              <AlertDialogAction
                variant={
                  reviewAction.status === 'rejected' ? 'destructive' : 'default'
                }
                disabled={reviewingId !== null || !reason.trim()}
                onClick={(event) => {
                  event.preventDefault()
                  void confirmReviewAction()
                }}
              >
                {reviewingId !== null
                  ? t('storeVerification.processing')
                  : reviewAction.status === 'approved'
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
          className={`store-verification-toast store-verification-toast--${toast.tone}`}
          role={toast.tone === 'error' ? 'alert' : 'status'}
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}
