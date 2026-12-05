import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { Link } from 'react-router'

export default function SuccessMessage() {
  const { t } = useTranslation()
  return (
    <section className="proposal-success-content" aria-labelledby="success-title">
      <div className="proposal-success-icon" aria-hidden="true">
        <span>
          <Check />
        </span>
      </div>
      <span className="proposal-success-eyebrow">{t('business.proposalSuccess.eyebrow')}</span>
      <h1 id="success-title">{t('business.proposalSuccess.title')}</h1>
      <p>{t('business.proposalSuccess.description')}</p>
      <Link className="proposal-success-home-button" to="/business/home-page-cafes">
        {t('business.proposalSuccess.backHome')}
      </Link>
      <span className="proposal-success-reference">
        {t('business.proposalSuccess.stayUpdated')}
      </span>
    </section>
  )
}
