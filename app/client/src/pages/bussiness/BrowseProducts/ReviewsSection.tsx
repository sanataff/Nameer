import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { listProductReviews, type CatalogReview } from '@/api/catalog'

type ReviewsSectionProps = {
  productId?: string
  productName?: string
}

const dateFormat = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const ratingFormat = new Intl.NumberFormat('ar-SA-u-nu-latn', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export default function ReviewsSection({ productId, productName }: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<CatalogReview[]>([])
  const [loading, setLoading] = useState(Boolean(productId))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!productId) return

    let active = true

    listProductReviews(productId, { page: 1, limit: 6 })
      .then((response) => {
        if (active) {
          setReviews(response.data)
          setError('')
        }
      })
      .catch(() => {
        if (active) setError('تعذر تحميل التقييمات. تحقق من الاتصال وحاول مرة أخرى.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [productId])

  const average = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0

  return (
    <section className="dessert-reviews" aria-labelledby="dessert-reviews-title">
      <div className="dessert-reviews-heading">
        <div>
          <span className="browse-products-eyebrow">من تجارب عملائنا</span>
          <h2 id="dessert-reviews-title">
            {productName ? `تقييمات ${productName}` : 'تقييمات المنتجات'}
          </h2>
        </div>
        <span className="dessert-reviews-summary">
          <Star aria-hidden="true" />
          {reviews.length ? ratingFormat.format(average) : '—'} <small>من ٥</small>
        </span>
      </div>

      {loading ? (
        <p className="dessert-reviews-status" role="status">جارٍ تحميل التقييمات...</p>
      ) : error ? (
        <p className="dessert-reviews-status" role="alert">{error}</p>
      ) : reviews.length ? (
        <div className="dessert-reviews-grid">
          {reviews.map((review) => (
            <article className="dessert-review-card" key={review.id}>
              <div className="dessert-review-header">
                <span className="dessert-review-avatar review-avatar-sand" aria-hidden="true">
                  <Star />
                </span>
                <div className="dessert-review-author">
                  <h3>عميل موثّق</h3>
                  <span>{dateFormat.format(new Date(review.createdAt))}</span>
                </div>
                <span className="dessert-review-rating">
                  <Star aria-hidden="true" />
                  {ratingFormat.format(review.rating)}
                </span>
              </div>
              {review.comment && <p>{review.comment}</p>}
            </article>
          ))}
        </div>
      ) : (
        <p className="dessert-reviews-status" role="status">
          لا توجد تقييمات لهذا المنتج بعد.
        </p>
      )}
    </section>
  )
}
