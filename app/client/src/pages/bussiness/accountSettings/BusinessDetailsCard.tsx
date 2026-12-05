import { useTranslation } from 'react-i18next'
import { Mail, MapPin, Pencil, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useCurrentUser } from '@/components/auth/ProtectedRoute'

type BusinessDetailsCardProps = {
  onEdit: () => void
}

export default function BusinessDetailsCard({ onEdit }: BusinessDetailsCardProps) {
  const { t } = useTranslation()
  const { name, email, phone, businessName,city} = useCurrentUser()

  return (
    <Card className="account-settings-card">
      <CardHeader className="account-settings-card-header">
        <CardTitle className="account-settings-card-title">{t('business.accountSettings.businessDetails')}</CardTitle>
        <CardAction>
          <Button
            className="account-settings-edit-button"
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('business.accountSettings.editBusinessDetails')}
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="account-settings-card-content">
        <p className="account-settings-business-name"> {businessName} { name} </p>
        <dl className="account-settings-detail-list">
          <div className="account-settings-detail">
            <MapPin aria-hidden="true" />
            <dt className="sr-only">{t('business.accountSettings.address')}</dt>
            <dd> {city}</dd>
          </div>
          <div className="account-settings-detail">
            <Phone aria-hidden="true" />
            <dt className="sr-only">{t('business.accountSettings.phone')}</dt>
            <dd dir="ltr">{phone}</dd>
          </div>
          <div className="account-settings-detail">
            <Mail aria-hidden="true" />
            <dt className="sr-only">{t('business.accountSettings.email')}</dt>
            <dd>
              <a href="mailto:rosacafe@gmail.com">{email}</a>
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}
