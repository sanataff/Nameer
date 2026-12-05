import { useTranslation } from 'react-i18next'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { Link } from 'react-router'

export default function CustomOrderCTA() {
  const { t } = useTranslation()
  return (
    <section className="custom-order-cta" aria-labelledby="custom-order-title">
      <span className="custom-order-icon" aria-hidden="true">
        <Sparkles />
      </span>
      <div className="custom-order-copy">
        <h2 id="custom-order-title">{t('business.customOrder.title')}</h2>
        <p>{t('business.customOrder.description')}</p>
      </div>
      <Link className="custom-order-button" to="/business/requests">
        {t('business.customOrder.cta')}
        <ArrowLeft aria-hidden="true" />
      </Link>
    </section>
  )
}
