import { useEffect, useMemo, useState } from 'react'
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
  ['الكعك', ['كيك', 'cake', 'كب كيك', 'cupcake']],
  ['المعمول', ['معمول', 'maamoul', 'بسكويت', 'cookie']],
  ['المخبوزات', ['مخبوز', 'خبز', 'bakery', 'كرواسون', 'croissant']],
  ['التشيزكيك', ['تشيز', 'cheesecake']],
]

function categoryFor(text: string) {
  const haystack = text.toLowerCase()
  return (
    CATEGORY_KEYWORDS.find(([, words]) =>
      words.some((word) => haystack.includes(word.toLowerCase())),
    )?.[0] ?? 'أخرى'
  )
}

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] ?? '؟') + (parts[1]?.[0] ?? '')
}

function toVendor(producer: CatalogProducer, index: number): DessertVendor {
  const name = producer.name.ar || producer.name.en
  const specialty =
    producer.description.ar || producer.description.en || producer.city

  return {
    name,
    initials: initialsFor(name),
    specialty,
    category: categoryFor(`${name} ${specialty}`),
    delivery: '',
    minimum: '',
    rating: producer.rating > 0 ? producer.rating.toFixed(1) : 'جديد',
    artwork: producer.logoUrl || FALLBACK_ARTWORK[index % FALLBACK_ARTWORK.length],
    tag: producer.city,
  }
}

export default function CafesMarketplacePage() {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('الكل')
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
        if (active) setError('تعذر تحميل المتاجر. تحقق من الاتصال وحاول مرة أخرى.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const vendors = useMemo(
    () => producers.map((producer, index) => toVendor(producer, index)),
    [producers],
  )

  const visibleVendors = vendors.filter((vendor) => {
    const matchesSearch = `${vendor.name} ${vendor.specialty}`.includes(search.trim())
    const matchesCategory =
      selectedCategory === 'الكل' || vendor.category === selectedCategory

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
        ? `أزلنا ${vendorName} من مفضلاتك`
        : `أضفنا ${vendorName} إلى مفضلاتك`,
    )
  }

  return (
    <div className="marketplace-page" dir="rtl" lang="ar">
      <Navbar query={search} onQueryChange={setSearch} searchLabel="ابحث عن متجر أو حلوى" />
      <main className="marketplace-main">
        {notice && <NoticeBanner message={notice} onDismiss={() => setNotice('')} />}
        <HeroSection />
        <section className="marketplace-vendors" aria-labelledby="vendors-title">
          <div className="marketplace-section-heading">
            <div>
              <span className="marketplace-section-kicker">نكهات تستحق التجربة</span>
              <h2 id="vendors-title">اكتشف متاجر الحلويات</h2>
              <p>تشكيلة لذيذة من متاجر قريبة منك</p>
            </div>
            <span className="marketplace-vendor-count">
              {visibleVendors.length.toLocaleString('ar-SA')} متاجر
            </span>
          </div>
          <CategoryTabs
            categories={categories}
            selectedCategory={selectedCategory}
            onSelect={setSelectedCategory}
          />
          {loading ? (
            <p className="marketplace-vendors-status" role="status">جارٍ تحميل المتاجر...</p>
          ) : error ? (
            <div className="marketplace-empty-state" role="alert">
              <span aria-hidden="true">⚠</span>
              <h3>تعذر تحميل المتاجر</h3>
              <p>{error}</p>
            </div>
          ) : (
            <VendorGrid
              vendors={visibleVendors}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onResetFilters={() => {
                setSearch('')
                setSelectedCategory('الكل')
              }}
            />
          )}
        </section>
        <MarketplaceFooter />
      </main>
    </div>
  )
}
