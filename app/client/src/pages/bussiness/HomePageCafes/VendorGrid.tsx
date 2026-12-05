import { useTranslation } from 'react-i18next'
import type { DessertVendor } from './vendors'
import VendorCard from './VendorCard'

type VendorGridProps = {
  vendors: DessertVendor[]
  favorites: string[]
  onToggleFavorite: (vendorName: string) => void
  onResetFilters: () => void
}

export default function VendorGrid({
  vendors,
  favorites,
  onToggleFavorite,
  onResetFilters,
}: VendorGridProps) {
  const { t } = useTranslation()
  if (vendors.length === 0) {
    return (
      <div className="marketplace-empty-state" role="status">
        <span aria-hidden="true">🍪</span>
        <h3>{t('business.marketplace.emptyTitle')}</h3>
        <p>{t('business.marketplace.emptyDescription')}</p>
        <button type="button" onClick={onResetFilters}>
          {t('business.marketplace.showAll')}
        </button>
      </div>
    )
  }

  return (
    <div className="marketplace-vendor-grid">
      {vendors.map((vendor) => (
        <VendorCard
          key={vendor.name}
          vendor={vendor}
          isFavorite={favorites.includes(vendor.name)}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  )
}
