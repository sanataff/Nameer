import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function BusinessRequestsPagination({ page, totalPages, onPageChange }: {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}) {
  const { t } = useTranslation()
  if (totalPages < 2) return null

  return (
    <nav className="mt-4 flex flex-wrap items-center gap-3" aria-label={t('businessRequests.pagination')}>
      <Button type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => onPageChange(page - 1)}>
        {t('businessRequests.previous')}
      </Button>
      <span>{t('businessRequests.page', { page, totalPages })}</span>
      <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
        {t('businessRequests.next')}
      </Button>
    </nav>
  )
}
