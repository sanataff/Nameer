import { useEffect, useMemo, useState } from 'react'
import CustomOrderCTA from './CustomOrderCTA'
import ProductCard, { type DessertProduct } from './ProductCard'
import ReviewsSection from './ReviewsSection'
import { Navbar } from '../shoppingCart/Navbar'
import { useCart } from '../shoppingCart/cart-context'
import { mergeCartItems } from '../shoppingCart/cart-data'
import { listCatalogProducts, type CatalogProduct } from '@/api/catalog'
import './browseProducts.css'

export default function BrowseProductsPage() {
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
        if (active) setError('تعذر تحميل المنتجات. تحقق من الاتصال وحاول مرة أخرى.')
      } finally {
        if (active) setLoading(false)
      }
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search])

  const visibleProducts = useMemo<DessertProduct[]>(() =>
    products.map((product) => ({
      id: product.id,
      name: product.name.ar,
      description: product.description.ar,
      price: product.price,
      image: '',
      style: product.category,
    })),
  [products])

  return (
    <div className="browse-products-page" dir="rtl" lang="ar">
      <Navbar query={search} onQueryChange={setSearch} searchLabel="بحث عن منتج" />
      <main className="browse-products-main">
        <header className="browse-products-heading">
          <div>
            <span className="browse-products-eyebrow">صنع بحب، ويُقدّم طازجاً</span>
            <h1>حلويات ليلى</h1>
            <p>تصفح المنتجات والأسعار</p>
          </div>
          <span className="browse-products-count">
            {visibleProducts.length.toLocaleString('ar-SA')} منتجات
          </span>
        </header>

        {notice && (
          <div className="browse-products-toast" role="status" aria-live="polite">
            <span aria-hidden="true">✓</span>
            <span>{notice}</span>
            <button
              type="button"
              aria-label="إخفاء الإشعار"
              onClick={() => setNotice('')}
            >
              ×
            </button>
          </div>
        )}

        {loading ? (
          <div className="browse-products-empty" role="status">جارٍ تحميل المنتجات...</div>
        ) : error ? (
          <div className="browse-products-empty" role="alert">{error}</div>
        ) : visibleProducts.length > 0 ? (
          <section className="browse-products-grid" aria-label="منتجات حلويات ليلى">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAdd={() => {
                  setItems((current) => mergeCartItems(current, [{
                    id: product.id,
                    name: product.name,
                    business: 'حلويات ليلى',
                    unitPrice: product.price,
                    quantity: 15,
                    image: product.image,
                  }]))
                  setNotice(`أضفنا ١٥ قطعة من ${product.name} إلى سلة التسوق`)
                }}
              />
            ))}
          </section>
        ) : (
          <div className="browse-products-empty" role="status">
            <span aria-hidden="true">⌕</span>
            <h2>ما لقينا منتجات بهذا الاسم</h2>
            <p>جرّب البحث بكلمة ثانية.</p>
            <button type="button" onClick={() => setSearch('')}>
              عرض كل المنتجات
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
        <span>حلويات ليلى</span>
        <span className="browse-products-footer-divider" aria-hidden="true" />
        <span>حلاوة كل يوم تبدأ من هنا</span>
      </footer>
    </div>
  )
}
