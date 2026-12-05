import { Package } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useEffect, useState } from 'react'
import { useProductsApi, type Product } from '@/api/products'

type RecentProductsSectionProps = {
  onManageProducts: () => void
}

export function RecentProductsSection({ onManageProducts }: RecentProductsSectionProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.split('-')[0] ?? 'ar'
  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(language === 'ar' ? 'ar-SA' : 'en-SA', {
      maximumFractionDigits: 0,
    }).format(amount)
  const { listProducts } = useProductsApi()
  const [products, setProducts] = useState<Product[]>([])
  useEffect(() => {
    let active = true
    listProducts()
      .then((data) => { if (active) setProducts(data.slice(0, 3)) })
      .catch(() => { if (active) setProducts([]) })
    return () => { active = false }
  }, [listProducts])

  return (
    <section
      className="dashboard-products-section dashboard-overview-products"
      aria-labelledby="products-heading"
    >
      <header className="dashboard-section-heading">
        <div>
          <h2 id="products-heading">{t('supplierDashboard.recentProducts')}</h2>
          <p>{t('supplierDashboard.recentProductsDescription')}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={onManageProducts}
        >
          <Package aria-hidden="true" />
          {t('supplierDashboard.manageProducts')}
        </Button>
      </header>
      <div className="dashboard-products">
        {products.map((product) => (
          <Card className="dashboard-product-card" key={product.id}>
            <div
              className="product-image-placeholder"
            >
              <Package aria-hidden="true" />
            </div>
            <CardContent className="product-card-content">
              <div className="product-title-row">
                <h3>{language === 'ar' ? product.name.ar : product.name.en}</h3>
                <Badge variant="outline">
                  {t(`supplierProducts.categories.${product.category}`)}
                </Badge>
              </div>
              <p>
                {t('supplierDashboard.stockAvailable', {
                  count: formatMoney(product.quantity),
                })}
              </p>
              <strong>
                {formatMoney(product.price)} {t('supplierDashboard.currency')}{' '}
                <span>/ {t('supplierDashboard.unit')}</span>
              </strong>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
