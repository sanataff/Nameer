import { useTranslation } from 'react-i18next'
import { CircleHelp } from 'lucide-react'

export function ContactUs({ onContact }: { onContact: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="confirmation-contact" aria-label={t('business.confirmation.helpLabel')}>
      <button type="button" onClick={onContact}>
        <CircleHelp aria-hidden="true" />
        <span><small>{t('business.confirmation.needHelp')}</small><span>{t('business.confirmation.contactUs')}</span></span>
      </button>
    </section>
  )
}
