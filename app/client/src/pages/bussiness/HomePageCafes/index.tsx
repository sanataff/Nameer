import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import '@fontsource-variable/noto-sans-arabic'
import { categories, type DessertVendor } from './vendors'
import CategoryTabs from './CategoryTabs'
import HeroSection from './HeroSection'
import MarketplaceFooter from './MarketplaceFooter'
import NoticeBanner from './NoticeBanner'
import VendorGrid from './VendorGrid'
import './HomePage-Cafes.css'
import { Navbar } from '../shoppingCart/Navbar'
import '@/App.css'
import '../shoppingCart/shopping-cart.css'
import '../chat/business-chat.css'
import { listCatalogProducers, type CatalogProducer } from '@/api/catalog'
import bakery from '../image/bakery.jpeg'
import cake from '../image/cake.jpeg'
import cheesecake from '../image/cheesecake.jpeg'
import cupcake from '../image/cupcake.jpeg'
import eidSweet from '../image/eid-sweets.jpeg'
import sweet from '../image/sweet.jpeg'

// Approved producers come from the API and have no artwork field of their own,
// so cycle through the local illustrations when there is no logo.
const FALLBACK_ARTWORK = [cake, eidSweet, bakery, cheesecake, cupcake, sweet]

const CATEGORY_KEYWORDS: Array<[string, string[]]> = [
  ['cakes', ['كيك', 'cake', 'كب كيك', 'cupcake']],
  ['maamoul', ['معمول', 'maamoul', 'بسكويت', 'cookie']],
  ['bakery', ['مخبوز', 'خبز', 'bakery', 'كرواسون', 'croissant']],
  ['cheesecake', ['تشيز', 'cheesecake']],
]

function categoryFor(text: string) {
  const haystack = text.toLowerCase()
  return (
    CATEGORY_KEYWORDS.find(([, words]) =>
      words.some((word) => haystack.includes(word.toLowerCase())),
    )?.[0] ?? 'other'
  )
}

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')
}

function toVendor(producer: CatalogProducer, index: number, newLabel: string, language: string): DessertVendor {
  const name = language === 'ar'
    ? (producer.name.ar || producer.name.en)
    : (producer.name.en || producer.name.ar)
  const specialty = language === 'ar'
    ? (producer.description.ar || producer.description.en || producer.city)
    : (producer.description.en || producer.description.ar || producer.city)

  return {
    name,
    initials: initialsFor(name),
    specialty,
    category: categoryFor(`${name} ${specialty}`),
    delivery: '',
    minimum: '',
    rating: producer.rating > 0 ? producer.rating.toFixed(1) : newLabel,
    artwork: producer.logoUrl || FALLBACK_ARTWORK[index % FALLBACK_ARTWORK.length],
    tag: producer.city,
  }
}

export default function CafesMarketplacePage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [notice, setNotice] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [producers, setProducers] = useState<CatalogProducer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    listCatalogProducers({ page: 1, limit: 50 })
      .then((response) => {
        if (active) setProducers(response.data)
      })
      .catch(() => {
        if (active) setError(t('business.marketplace.loadError'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [t])

  const vendors = useMemo(
    () => producers.map((producer, index) => toVendor(producer, index, t('business.marketplace.new'), language)),
    [producers, t, language],
  )

  const visibleVendors = vendors.filter((vendor) => {
    const matchesSearch = `${vendor.name} ${vendor.specialty}`.includes(search.trim())
    const matchesCategory =
      selectedCategory === 'all' || vendor.category === selectedCategory

    return matchesSearch && matchesCategory
  })

  const toggleFavorite = (vendorName: string) => {
    const isFavorite = favorites.includes(vendorName)
    setFavorites((current) =>
      isFavorite
        ? current.filter((name) => name !== vendorName)
        : [...current, vendorName],
    )
    setNotice(
      isFavorite
        ? t('business.marketplace.favoritesRemoved', { name: vendorName })
        : t('business.marketplace.favoritesAdded', { name: vendorName }),
    )
  }

  return (
    <div className="marketplace-page" dir={direction} lang={language}>
      <Navbar query={search} onQueryChange={setSearch} searchLabel={t('business.marketplace.searchStore')} />
      <main className="marketplace-main">
        {notice && <NoticeBanner message={notice} onDismiss={() => setNotice('')} />}
        <HeroSection />
        <section className="marketplace-vendors" aria-labelledby="vendors-title">
          <div className="marketplace-section-heading">
            <div>
              <span className="marketplace-section-kicker">{t('business.marketplace.kicker')}</span>
              <h2 id="vendors-title">{t('business.marketplace.title')}</h2>
              <p>{t('business.marketplace.subtitle')}</p>
            </div>
            <span className="marketplace-vendor-count">
              {t('business.marketplace.vendorCount', { count: visibleVendors.length.toLocaleString(language) })}
            </span>
          </div>
          <CategoryTabs
            categories={categories}
            selectedCategory={selectedCategory}
            onSelect={setSelectedCategory}
          />
          {loading ? (
            <p className="marketplace-vendors-status" role="status">{t('business.marketplace.loading')}</p>
          ) : error ? (
            <div className="marketplace-empty-state" role="alert">
              <span aria-hidden="true">⚠</span>
              <h3>{t('business.marketplace.errorTitle')}</h3>
              <p>{error}</p>
            </div>
          ) : (
            <VendorGrid
              vendors={visibleVendors}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onResetFilters={() => {
                setSearch('')
                setSelectedCategory('all')
              }}
            />
          )}
        </section>
        <MarketplaceFooter />
      </main>
    </div>
  )
}
