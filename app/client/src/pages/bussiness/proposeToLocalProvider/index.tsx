import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import ProposalForm from './ProposalForm'
import { Navbar } from '../shoppingCart/Navbar'
import RequestSummaryCard from './RequestSummaryCard'
import './proposeToLocalProvider.css'

export default function ProposeToLocalProviderPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  const [feedback, setFeedback] = useState('')
  const navigate = useNavigate()

  return (
    <div className="proposal-page" dir={direction} lang={language}>
      <Navbar searchLabel={t('business.proposal.searchLabel')} onNotification={() => setFeedback(t('business.proposal.noNotifications'))} />

      <main className="proposal-main">
        <header className="proposal-page-heading">
          <span className="proposal-eyebrow">{t('business.proposal.eyebrow')}</span>
          <h1>{t('business.proposal.title')}</h1>
          <p>{t('business.proposal.description')}</p>
        </header>

        {feedback && (
          <div className="proposal-feedback" role="status" aria-live="polite">
            <span>{feedback}</span>
            <button
              type="button"
              aria-label={t('business.proposal.dismiss')}
              onClick={() => setFeedback('')}
            >
              ×
            </button>
          </div>
        )}

        <div className="proposal-layout">
          <RequestSummaryCard />
          <ProposalForm
            onSubmit={() => navigate('/business/propose-to-local-provider/success')}
          />
        </div>

        <footer className="proposal-footer">
          <span className="proposal-footer-mark" aria-hidden="true">ن</span>
          <span>{t('business.proposal.footerBrand')}</span>
          <span className="proposal-footer-divider" aria-hidden="true" />
          <span>{t('business.proposal.footerTagline')}</span>
        </footer>
      </main>
    </div>
  )
}
