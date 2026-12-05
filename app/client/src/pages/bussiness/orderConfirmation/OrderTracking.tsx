import { useTranslation } from 'react-i18next'
import { Check, Package } from 'lucide-react'

const stageKeys = ['reviewed', 'preparing', 'onTheWay', 'delivered'] as const

export function OrderTracking() {
  const { t } = useTranslation()
  return (
    <section className="confirmation-tracking" aria-labelledby="tracking-title">
      <h2 id="tracking-title">{t('business.confirmation.trackingTitle')}</h2>
      <ol>
        {stageKeys.map((stageKey, index) => (
          <li key={stageKey} className={index === 0 ? 'confirmation-stage-complete' : undefined}
            aria-current={index === 0 ? 'step' : undefined}>
            <span className="confirmation-stage-icon" aria-hidden="true">{index === 0 ? <Check /> : <Package />}</span>
            <span>{t(`business.confirmation.stages.${stageKey}`)}<span className="sr-only"> — {index === 0 ? t('business.confirmation.completed') : t('business.confirmation.notStarted')}</span></span>
          </li>
        ))}
      </ol>
    </section>
  )
}
