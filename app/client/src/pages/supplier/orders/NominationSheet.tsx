import type { FormEvent } from 'react'
import { useState } from 'react'
import type { BusinessOfferInput, BusinessRequest } from '@/api/business-requests'
import { useTranslation } from 'react-i18next'
import {
  CalendarDays,
  CircleDollarSign,
  MapPin,
  PackageCheck,
  ShoppingBag,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'

type NominationSheetProps = {
  selectedRequest: BusinessRequest
  onClose: () => void
  onSubmit: (offer: BusinessOfferInput) => Promise<void>
}

export default function NominationSheet({ selectedRequest, onClose, onSubmit }: NominationSheetProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('ar') ? 'ar' : 'en'
  const formatNumber = new Intl.NumberFormat(language, { maximumFractionDigits: 2 })
  const [submitting, setSubmitting] = useState(false)
  const [submitFailed, setSubmitFailed] = useState(false)
  const isSubmitted = selectedRequest.hasSubmittedOffer
  const disabled = isSubmitted || submitting

  async function submitNomination(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return

    const form = event.currentTarget
    const formData = new FormData(form)
    const details = String(formData.get('offerDetails') ?? '').trim()
    const detailsField = form.elements.namedItem('offerDetails')
    if (!details) {
      if (detailsField instanceof HTMLTextAreaElement) {
        detailsField.setCustomValidity(t('supplierDashboard.offerDetailsRequired'))
        detailsField.reportValidity()
      }
      return
    }

    setSubmitting(true)
    setSubmitFailed(false)
    try {
      await onSubmit({
        details,
        unitPrice: Number(formData.get('unitPrice')),
        deliveryDays: Number(formData.get('deliveryDays')),
        deliveryTime: String(formData.get('deliveryTime') ?? ''),
        providesDelivery: formData.get('providesDelivery') === 'on',
      })
    } catch {
      setSubmitFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !submitting) onClose() }}>
      <SheetContent className="business-request-dialog">
        <SheetHeader className="business-request-dialog-header">
          <Badge variant="outline">{selectedRequest.business[language]}</Badge>
          <SheetTitle>{selectedRequest.title[language]}</SheetTitle>
          <SheetDescription>{selectedRequest.description[language]}</SheetDescription>
        </SheetHeader>
        <div className="business-request-details">
          <div className="business-request-detail">
            <PackageCheck aria-hidden="true" />
            <div>
              <span>{t('supplierDashboard.requestProduct')}</span>
              <strong>{selectedRequest.product[language]}</strong>
            </div>
          </div>
          <div className="business-request-detail">
            <ShoppingBag aria-hidden="true" />
            <div>
              <span>{t('supplierDashboard.requestQuantityLabel')}</span>
              <strong>
                {t('supplierDashboard.requestQuantity', {
                  count: formatNumber.format(selectedRequest.quantity),
                })}
              </strong>
            </div>
          </div>
          <div className="business-request-detail">
            <CalendarDays aria-hidden="true" />
            <div>
              <span>{t('supplierDashboard.deliveryWindow')}</span>
              <strong>{selectedRequest.delivery[language]}</strong>
            </div>
          </div>
          <div className="business-request-detail">
            <MapPin aria-hidden="true" />
            <div>
              <span>{t('supplierDashboard.deliveryLocation')}</span>
              <strong>{selectedRequest.location[language]}</strong>
            </div>
          </div>
          <div className="business-request-detail">
            <CircleDollarSign aria-hidden="true" />
            <div>
              <span>{t('supplierDashboard.targetUnitPrice')}</span>
              <strong>
                {formatNumber.format(selectedRequest.unitPrice)} {t('supplierDashboard.currency')}
              </strong>
            </div>
          </div>
        </div>
        <form className="business-nomination-form" onSubmit={submitNomination}>
          <FieldGroup className="business-nomination-fields">
            <Field>
              <FieldLabel htmlFor="offer-details">
                {t('supplierDashboard.offerDetails')}
              </FieldLabel>
              <Textarea
                id="offer-details"
                name="offerDetails"
                placeholder={t('supplierDashboard.offerDetailsPlaceholder')}
                onChange={(event) => event.currentTarget.setCustomValidity('')}
                required
                rows={4}
                maxLength={2000}
                disabled={disabled}
              />
            </Field>
            <div className="business-nomination-row">
              <Field>
                <FieldLabel htmlFor="offer-unit-price">
                  {t('supplierDashboard.offerUnitPrice')}
                </FieldLabel>
                <Input
                  id="offer-unit-price"
                  name="unitPrice"
                  type="number"
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  inputMode="decimal"
                  required
                  disabled={disabled}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="offer-delivery-days">
                  {t('supplierDashboard.offerDeliveryDays')}
                </FieldLabel>
                <Input
                  id="offer-delivery-days"
                  name="deliveryDays"
                  type="number"
                  min="1"
                  max="365"
                  step="1"
                  placeholder={t('supplierDashboard.offerDeliveryDaysPlaceholder')}
                  required
                  disabled={disabled}
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="offer-delivery-time">
                {t('supplierDashboard.offerDeliveryTime')}
              </FieldLabel>
              <Input
                id="offer-delivery-time"
                name="deliveryTime"
                type="time"
                required
                disabled={disabled}
              />
            </Field>
            <label className="business-delivery-option" htmlFor="provides-delivery">
              <input
                id="provides-delivery"
                name="providesDelivery"
                type="checkbox"
                disabled={disabled}
              />
              <span>
                <strong>{t('supplierDashboard.providesDelivery')}</strong>
                <span>{t('supplierDashboard.providesDeliveryDescription')}</span>
              </span>
            </label>
          </FieldGroup>
          {submitFailed && <p role="alert">{t('businessRequests.offerError')}</p>}
          <SheetFooter className="business-nomination-footer">
            <Button type="submit" disabled={disabled}>
              {isSubmitted
                ? t('supplierDashboard.nominationSent')
                : t(submitting ? 'businessRequests.sendingOffer' : 'supplierDashboard.nominate')}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
