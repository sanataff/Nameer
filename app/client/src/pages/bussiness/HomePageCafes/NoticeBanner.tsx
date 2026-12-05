import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'

type NoticeBannerProps = {
  message: string
  onDismiss: () => void
}

export default function NoticeBanner({ message, onDismiss }: NoticeBannerProps) {
  const { t } = useTranslation()
  return (
    <div className="marketplace-notice" role="status" aria-live="polite">
      <Sparkles aria-hidden="true" />
      <span>{message}</span>
      <button type="button" aria-label={t('business.marketplace.dismissNotice')} onClick={onDismiss}>
        ×
      </button>
    </div>
  )
}
