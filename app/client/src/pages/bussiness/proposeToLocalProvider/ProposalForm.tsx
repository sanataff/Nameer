import { Check, ChevronDown, Send, Save } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

type ProposalFormProps = {
  onSubmit: () => void
}

export default function ProposalForm({ onSubmit }: ProposalFormProps) {
  const { t } = useTranslation()
  const [deliveryService, setDeliveryService] = useState(true)
  const [customPackaging, setCustomPackaging] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
    setDraftSaved(false)
  }

  const handleSaveDraft = () => {
    setDraftSaved(true)
  }

  return (
    <section className="proposal-card proposal-form-card" aria-labelledby="proposal-form-title">
      <div className="proposal-form-header">
        <span className="proposal-form-icon" aria-hidden="true">
          <Send />
        </span>
        <div>
          <span className="proposal-section-kicker">{t('business.proposal.formKicker')}</span>
          <h2 className="proposal-card-title" id="proposal-form-title">{t('business.proposal.formTitle')}</h2>
          <p className="proposal-card-description">{t('business.proposal.formDescription')}</p>
        </div>
      </div>

      <form className="proposal-form" onSubmit={handleSubmit}>
        <FieldGroup className="proposal-fields">
          <Field className="proposal-field proposal-field-full">
            <FieldLabel htmlFor="proposal-description">
              {t('business.proposal.descriptionLabel')} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Textarea
              id="proposal-description"
              name="description"
              placeholder={t('business.proposal.descriptionPlaceholder')}
              rows={5}
              minLength={20}
              required
            />
            <span className="proposal-field-hint">
              {t('business.proposal.descriptionHint')}
            </span>
          </Field>

          <Field className="proposal-field">
            <FieldLabel htmlFor="proposal-unit-price">
              {t('business.proposal.unitPrice')} <span aria-hidden="true">*</span>
            </FieldLabel>
            <div className="proposal-input-with-unit">
              <Input
                id="proposal-unit-price"
                name="unitPrice"
                type="number"
                min="0.1"
                step="0.1"
                placeholder={t('business.proposal.unitPricePlaceholder')}
                required
              />
              <span>{t('business.common.currency')}</span>
            </div>
          </Field>

          <Field className="proposal-field">
            <FieldLabel htmlFor="proposal-total">
              {t('business.proposal.totalCost')} <span aria-hidden="true">*</span>
            </FieldLabel>
            <div className="proposal-input-with-unit">
              <Input
                id="proposal-total"
                name="total"
                type="number"
                min="1"
                step="1"
                placeholder={t('business.proposal.totalCostPlaceholder')}
                required
              />
              <span>{t('business.common.currency')}</span>
            </div>
          </Field>

          <Field className="proposal-field">
            <FieldLabel htmlFor="proposal-preparation">
              {t('business.proposal.preparationTime')} <span aria-hidden="true">*</span>
            </FieldLabel>
            <div className="proposal-select-wrap">
              <select id="proposal-preparation" name="preparation" required defaultValue="">
                <option value="" disabled>{t('business.proposal.choosePreparation')}</option>
                <option value="1">{t('business.proposal.prepOneDay')}</option>
                <option value="2">{t('business.proposal.prepTwoDays')}</option>
                <option value="3-5">{t('business.proposal.prepThreeToFive')}</option>
                <option value="week">{t('business.proposal.prepWeek')}</option>
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
          </Field>

          <Field className="proposal-field">
            <FieldLabel htmlFor="proposal-delivery-time">
              {t('business.proposal.deliveryTime')} <span aria-hidden="true">*</span>
            </FieldLabel>
            <div className="proposal-select-wrap">
              <select id="proposal-delivery-time" name="deliveryTime" required defaultValue="">
                <option value="" disabled>{t('business.proposal.chooseDelivery')}</option>
                <option value="morning">{t('business.proposal.morning')}</option>
                <option value="noon">{t('business.proposal.noon')}</option>
                <option value="evening">{t('business.proposal.evening')}</option>
                <option value="flexible">{t('business.proposal.flexible')}</option>
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
          </Field>
        </FieldGroup>

        <fieldset className="proposal-extras">
          <legend>{t('business.proposal.extras')} <span>{t('business.proposal.optional')}</span></legend>
          <label className="proposal-check-option">
            <input
              type="checkbox"
              name="deliveryService"
              checked={deliveryService}
              onChange={(event) => setDeliveryService(event.target.checked)}
            />
            <span className="proposal-checkbox-visual" aria-hidden="true">
              <Check />
            </span>
            <span className="proposal-check-copy">
              <strong>{t('business.proposal.deliveryService')}</strong>
              <small>{t('business.proposal.deliveryServiceHelp')}</small>
            </span>
          </label>
          <label className="proposal-check-option">
            <input
              type="checkbox"
              name="customPackaging"
              checked={customPackaging}
              onChange={(event) => setCustomPackaging(event.target.checked)}
            />
            <span className="proposal-checkbox-visual" aria-hidden="true">
              <Check />
            </span>
            <span className="proposal-check-copy">
              <strong>{t('business.proposal.customPackaging')}</strong>
              <small>{t('business.proposal.customPackagingHelp')}</small>
            </span>
          </label>
        </fieldset>

        <div className="proposal-form-actions">
          <Button className="proposal-submit-button" type="submit" size="lg">
            <Send data-icon="inline-end" />
            {t('business.proposal.submit')}
          </Button>
          <Button
            className="proposal-draft-button"
            type="button"
            variant="outline"
            size="lg"
            onClick={handleSaveDraft}
          >
            <Save data-icon="inline-end" />
            {t('business.proposal.saveDraft')}
          </Button>
        </div>
        <p className="proposal-form-footnote" role="status" aria-live="polite">
          {draftSaved
            ? t('business.proposal.draftSaved')
            : t('business.proposal.sendNote')}
        </p>
      </form>
    </section>
  )
}
