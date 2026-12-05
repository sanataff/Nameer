import { useTranslation } from 'react-i18next'
import { Clock3, Heart, ShoppingBag, Star } from 'lucide-react'
import { Link } from 'react-router'
import type { DessertVendor } from './vendors'

type VendorCardProps = {
  vendor: DessertVendor
  isFavorite: boolean
  onToggleFavorite: (vendorName: string) => void
}

export default function VendorCard({
  vendor,
  isFavorite,
  onToggleFavorite,
}: VendorCardProps) {
  const { t } = useTranslation()
  return (
    <article className="marketplace-vendor-card">
      <div
        className="marketplace-vendor-artwork"
        role="group"
        aria-label={t('business.marketplace.vendorAria', { name: vendor.name, specialty: vendor.specialty })}
      >
        <img className="marketplace-vendor-image" src={vendor.artwork} alt="" />
        {vendor.tag && <span className="marketplace-artwork-tag">{vendor.tag}</span>}
        <button
          className={`marketplace-favorite${isFavorite ? ' is-favorite' : ''}`}
          type="button"
          aria-label={
            isFavorite
              ? t('business.marketplace.removeFavorite', { name: vendor.name })
              : t('business.marketplace.addFavorite', { name: vendor.name })
          }
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(vendor.name)}
        >
          <Heart aria-hidden="true" />
        </button>
      </div>
      <div className="marketplace-vendor-body">
        <div className="marketplace-vendor-topline">
          <span className="marketplace-vendor-avatar">
            {vendor.initials}
          </span>
          <span className="marketplace-rating">
            <Star aria-hidden="true" />
            {vendor.rating}
          </span>
        </div>
        <h3>{vendor.name}</h3>
        <p className="marketplace-vendor-specialty">{vendor.specialty}</p>
        <div className="marketplace-vendor-details">
          {vendor.delivery && (
            <span>
              <Clock3 aria-hidden="true" />
              {vendor.delivery}
            </span>
          )}
          {vendor.minimum && (
            <span>
              <ShoppingBag aria-hidden="true" />
              {t('business.marketplace.minimum', { amount: vendor.minimum })}
            </span>
          )}
        </div>
        <div className="marketplace-vendor-buttons">
          <Link
            className="marketplace-browse-button"
            to="/business/browse-products"
          >
            {t('business.marketplace.browseProducts')}
          </Link>
          <Link
            className="marketplace-contact-button"
            to={`/business/chat?contact=${encodeURIComponent(vendor.name)}`}
          >
            {t('business.marketplace.contact')}
          </Link>
        </div>
      </div>
    </article>
  )
}
