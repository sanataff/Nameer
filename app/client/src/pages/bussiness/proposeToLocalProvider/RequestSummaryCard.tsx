import { useTranslation } from 'react-i18next'
import {
  CalendarDays,
  Clock3,
  PackageCheck,
  Wallet,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export default function RequestSummaryCard() {
  const { t } = useTranslation()
  const requestDetails = [
    {
      label: t('business.proposal.details.budget'),
      value: t('business.proposal.details.budgetValue'),
      Icon: Wallet,
    },
    {
      label: t('business.proposal.details.quantity'),
      value: t('business.proposal.details.quantityValue'),
      Icon: PackageCheck,
    },
    {
      label: t('business.proposal.details.delivery'),
      value: t('business.proposal.details.deliveryValue'),
      Icon: CalendarDays,
    },
    {
      label: t('business.proposal.details.duration'),
      value: t('business.proposal.details.durationValue'),
      Icon: Clock3,
    },
  ]

  return (
    <Card className="proposal-card request-summary-card">
      <CardHeader className="proposal-card-header">
        <div className="proposal-card-heading-copy">
          <span className="proposal-section-kicker">{t('business.proposal.requestKicker')}</span>
          <CardTitle className="proposal-card-title">{t('business.proposal.requestTitle')}</CardTitle>
          <CardDescription className="proposal-card-description">
            {t('business.proposal.requestDescription')}
          </CardDescription>
        </div>
        <span className="proposal-request-status">
          <span aria-hidden="true" />
          {t('business.proposal.receivingOffers')}
        </span>
      </CardHeader>

      <CardContent className="proposal-card-content">
        <div className="proposal-customer">
          <span className="proposal-customer-avatar" aria-hidden="true">ر</span>
          <div>
            <span className="proposal-customer-label">{t('business.proposal.requesterLabel')}</span>
            <strong>{t('business.proposal.requesterName')}</strong>
          </div>
          <span className="proposal-customer-type">{t('business.proposal.requesterType')}</span>
        </div>

        <div className="proposal-request-intro">
          <h2>{t('business.proposal.requestHeading')}</h2>
          <p>{t('business.proposal.requestBody')}</p>
        </div>

        <dl className="proposal-request-details">
          {requestDetails.map(({ label, value, Icon }) => (
            <div className="proposal-detail-item" key={label}>
              <span className="proposal-detail-icon">
                <Icon aria-hidden="true" />
              </span>
              <div>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            </div>
          ))}
        </dl>

        <div className="proposal-request-note">
          <span aria-hidden="true">i</span>
          <p>{t('business.proposal.note')}</p>
        </div>
      </CardContent>
    </Card>
  )
}
