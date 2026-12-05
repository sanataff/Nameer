import { useTranslation } from 'react-i18next'

export default function MarketplaceFooter() {
  const { t } = useTranslation()
  return (
    <footer className="marketplace-footer">
      <span className="marketplace-footer-mark" aria-hidden="true">ن</span>
      <p>{t('business.marketplace.footerTagline')}</p>
    </footer>
  )
}
