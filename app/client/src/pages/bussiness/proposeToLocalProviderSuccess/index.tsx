import { useTranslation } from 'react-i18next'
import '@fontsource-variable/noto-sans-arabic'
import SuccessMessage from './SuccessMessage'
import { Navbar } from '../shoppingCart/Navbar'
import './proposeToLocalProviderSuccess.css'

export default function ProposeToLocalProviderSuccessPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  return (
    <div className="proposal-success-page" dir={direction} lang={language}>
      <Navbar />
      <main className="proposal-success-main">
        <SuccessMessage />
      </main>
      <footer className="proposal-success-footer">
        <span className="proposal-success-footer-mark" aria-hidden="true">ن</span>
        <span>{t('business.proposalSuccess.footerTagline')}</span>
      </footer>
    </div>
  )
}
