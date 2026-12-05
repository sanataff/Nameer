import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import CustomOrderCTA from './CustomOrderCTA'
import ProductCard, { type DessertProduct } from './ProductCard'
import ReviewsSection from './ReviewsSection'
import { Navbar } from '../shoppingCart/Navbar'
import { useCart } from '../shoppingCart/cart-context'
import { mergeCartItems } from '../shoppingCart/cart-data'
import { listCatalogProducts, type CatalogProduct } from '@/api/catalog'
import './browseProducts.css'

export default function BrowseProductsPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { setItems } = useCart()

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      if (active) {
        setLoading(true)
        setError('')
      }
      try {
        const response = await listCatalogProducts({
          page: 1,
          limit: 50,
          q: search.trim() || undefined,
          sort: 'newest',
        })
        if (active) setProducts(response.data)
      } catch {
        if (active) setError(t('business.browseProducts.loadError'))
      } finally {
        if (active) setLoading(false)
      }
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search, t])

  const visibleProducts = useMemo<DessertProduct[]>(() =>
    products.map((product) => ({
      id: product.id,
      name: language === 'ar' ? product.name.ar : (product.name.en || product.name.ar),
      description: language === 'ar' ? product.description.ar : (product.description.en || product.description.ar),
      price: product.price,
      image: '',
      style: product.category,
    })),
  [products, language])

  return (
    <div className="browse-products-page" dir={direction} lang={language}>
      <Navbar query={search} onQueryChange={setSearch} searchLabel={t('business.browseProducts.searchLabel')} />
      <main className="browse-products-main">
        <header className="browse-products-heading">
          <div>
            <span className="browse-products-eyebrow">{t('business.browseProducts.eyebrow')}</span>
            <h1>{t('business.browseProducts.title')}</h1>
            <p>{t('business.browseProducts.subtitle')}</p>
          </div>
          <span className="browse-products-count">
            {t('business.browseProducts.count', { count: visibleProducts.length.toLocaleString(language) })}
          </span>
        </header>

        {notice && (
          <div className="browse-products-toast" role="status" aria-live="polite">
            <span aria-hidden="true">✓</span>
            <span>{notice}</span>
            <button
              type="button"
              aria-label={t('business.common.dismissNotice')}
              onClick={() => setNotice('')}
            >
              ×
            </button>
          </div>
        )}

        {loading ? (
          <div className="browse-products-empty" role="status">{t('business.browseProducts.loading')}</div>
        ) : error ? (
          <div className="browse-products-empty" role="alert">{error}</div>
        ) : visibleProducts.length > 0 ? (
          <section className="browse-products-grid" aria-label={t('business.browseProducts.gridLabel')}>
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAdd={() => {
                  setItems((current) => mergeCartItems(current, [{
                    id: product.id,
                    name: product.name,
                    business: t('business.browseProducts.title'),
                    unitPrice: product.price,
                    quantity: 15,
                    image: product.image,
                  }]))
                  setNotice(t('business.browseProducts.addNotice', { name: product.name }))
                }}
              />
            ))}
          </section>
        ) : (
          <div className="browse-products-empty" role="status">
            <span aria-hidden="true">⌕</span>
            <h2>{t('business.browseProducts.emptyTitle')}</h2>
            <p>{t('business.browseProducts.emptyDescription')}</p>
            <button type="button" onClick={() => setSearch('')}>
              {t('business.browseProducts.showAll')}
            </button>
          </div>
        )}

        <CustomOrderCTA />
        <ReviewsSection
          key={visibleProducts[0]?.id ?? 'no-product'}
          productId={visibleProducts[0]?.id}
          productName={visibleProducts[0]?.name}
        />
      </main>
      <footer className="browse-products-footer">
        <span className="browse-products-footer-mark" aria-hidden="true">ل</span>
        <span>{t('business.browseProducts.title')}</span>
        <span className="browse-products-footer-divider" aria-hidden="true" />
        <span>{t('business.browseProducts.footerTagline')}</span>
      </footer>
    </div>
  )
}
