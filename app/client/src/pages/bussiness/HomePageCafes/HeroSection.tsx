import { useTranslation } from 'react-i18next'
import { ArrowDown } from 'lucide-react'

export default function HeroSection() {
  const { t } = useTranslation()
  return (
    <section className="marketplace-hero" aria-labelledby="marketplace-title">
      <div className="marketplace-hero-copy">
        <h1 id="marketplace-title">{t('business.marketplace.heroTitle')}</h1>
        <p>{t('business.marketplace.heroDescription')}</p>
        <a className="marketplace-hero-cta" href="#vendors-title">
          {t('business.marketplace.heroCta')}
          <ArrowDown aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}
