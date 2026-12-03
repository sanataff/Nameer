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
  return (
    <article className="dessert-product-card">
      <div
        className={`dessert-product-artwork artwork-${product.style}`}
        role="img"
        aria-label={`صورة توضيحية لمنتج ${product.name}`}
      >
        {product.image ? (
          <img className="dessert-product-image" src={product.image} alt="" />
        ) : null}
        <span className="dessert-artwork-caption">تحضير يومي طازج</span>
      </div>

      <div className="dessert-product-content">
        <div className="dessert-product-title-row">
          <h2>{product.name}</h2>
          <span className="dessert-product-price">
            {product.price.toLocaleString('ar-SA')}
            <small> ر.س</small>
            <small> / للقطعة</small>
          </span>
        </div>
        <p className="dessert-product-description">{product.description}</p>

        <div className="dessert-product-badges">
          <span className="dessert-product-badge badge-expiry">
            <Clock3 aria-hidden="true" />
            مدة الصلاحية: 3 أيام
          </span>
          <span className="dessert-product-badge badge-minimum">
            <ShoppingBag aria-hidden="true" />
            الحد الأدنى للطلب: 15 قطعة
          </span>
        </div>

        <Button
          className="dessert-product-add-button"
          type="button"
          size="lg"
          onClick={onAdd}
          aria-label={`أضف ١٥ قطعة من ${product.name} إلى السلة`}
        >
          <Check data-icon="inline-end" />
          أضف ١٥ قطعة إلى السلة
        </Button>
      </div>
    </article>
  )
}
