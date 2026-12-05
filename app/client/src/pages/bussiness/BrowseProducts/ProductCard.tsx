import { useTranslation } from 'react-i18next'
import { Check, Clock3, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
export type DessertProduct = {
  id: string
  name: string
  description: string
  price: number
  image: string
  style: string
}

type ProductCardProps = {
  product: DessertProduct
  onAdd: () => void
}

export default function ProductCard({ product, onAdd }: ProductCardProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  return (
    <article className="dessert-product-card">
      <div
        className={`dessert-product-artwork artwork-${product.style}`}
        role="img"
        aria-label={t('business.browseProducts.artworkAria', { name: product.name })}
      >
        {product.image ? (
          <img className="dessert-product-image" src={product.image} alt="" />
        ) : null}
        <span className="dessert-artwork-caption">{t('business.browseProducts.freshDaily')}</span>
      </div>

      <div className="dessert-product-content">
        <div className="dessert-product-title-row">
          <h2>{product.name}</h2>
          <span className="dessert-product-price">
            {product.price.toLocaleString(language)}
            <small> {t('business.common.currency')}</small>
            <small> {t('business.common.perPiece')}</small>
          </span>
        </div>
        <p className="dessert-product-description">{product.description}</p>

        <div className="dessert-product-badges">
          <span className="dessert-product-badge badge-expiry">
            <Clock3 aria-hidden="true" />
            {t('business.browseProducts.shelfLife')}
          </span>
          <span className="dessert-product-badge badge-minimum">
            <ShoppingBag aria-hidden="true" />
            {t('business.browseProducts.minimumOrder')}
          </span>
        </div>

        <Button
          className="dessert-product-add-button"
          type="button"
          size="lg"
          onClick={onAdd}
          aria-label={t('business.browseProducts.addAria', { name: product.name })}
        >
          <Check data-icon="inline-end" />
          {t('business.browseProducts.addToCart')}
        </Button>
      </div>
    </article>
  )
}
