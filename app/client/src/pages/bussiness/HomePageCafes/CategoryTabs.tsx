import { useTranslation } from 'react-i18next'

type CategoryTabsProps = {
  categories: readonly string[]
  selectedCategory: string
  onSelect: (category: string) => void
}

export default function CategoryTabs({
  categories,
  selectedCategory,
  onSelect,
}: CategoryTabsProps) {
  const { t } = useTranslation()
  return (
    <div
      className="marketplace-categories"
      role="group"
      aria-label={t('business.marketplace.categoriesLabel')}
    >
      {categories.map((category) => (
        <button
          key={category}
          className={`marketplace-category${selectedCategory === category ? ' is-active' : ''}`}
          type="button"
          aria-pressed={selectedCategory === category}
          onClick={() => onSelect(category)}
        >
          {t(`business.marketplace.categories.${category}`)}
        </button>
      ))}
    </div>
  )
}
