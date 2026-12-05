import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'
import { listProductReviews, type CatalogReview } from '@/api/catalog'

type ReviewsSectionProps = {
  productId?: string
  productName?: string
}

export default function ReviewsSection({ productId, productName }: ReviewsSectionProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const dateFormat = new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const ratingFormat = new Intl.NumberFormat(language === 'ar' ? 'ar-SA-u-nu-latn' : language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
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
        if (active) setError(t('business.reviews.loadError'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [productId, t])

  const average = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0

  return (
    <section className="dessert-reviews" aria-labelledby="dessert-reviews-title">
      <div className="dessert-reviews-heading">
        <div>
          <span className="browse-products-eyebrow">{t('business.reviews.eyebrow')}</span>
          <h2 id="dessert-reviews-title">
            {productName ? t('business.reviews.titleForProduct', { name: productName }) : t('business.reviews.title')}
          </h2>
        </div>
        <span className="dessert-reviews-summary">
          <Star aria-hidden="true" />
          {reviews.length ? ratingFormat.format(average) : '—'} <small>{t('business.reviews.outOfFive')}</small>
        </span>
      </div>

      {loading ? (
        <p className="dessert-reviews-status" role="status">{t('business.reviews.loading')}</p>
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
                  <h3>{t('business.reviews.verifiedCustomer')}</h3>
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
          {t('business.reviews.empty')}
        </p>
      )}
    </section>
  )
}
