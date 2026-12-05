import { useTranslation } from 'react-i18next'
import { Wallet } from 'lucide-react'
import type { Payment } from './checkout-types'

export function PaymentMethod({ selected, onSelect }: { selected: Payment | ''; onSelect: (value: Payment) => void }) {
  const { t } = useTranslation()
  return (
    <section className="checkout-payment">
      <div className="checkout-section-heading"><Wallet aria-hidden="true" /><div><h2>{t('business.checkout.paymentMethod')}</h2><p>{t('business.checkout.paymentHelp')}</p></div></div>
      <fieldset><legend className="sr-only">{t('business.checkout.chooseOnePayment')}</legend>
        <label className="checkout-option"><input type="radio" name="payment" checked={selected === 'mada'} onChange={() => onSelect('mada')} />{t('business.checkout.mada')}</label>
        <label className="checkout-option"><input type="radio" name="payment" checked={selected === 'cash'} onChange={() => onSelect('cash')} />{t('business.checkout.cashOnDelivery')}</label>
      </fieldset>
    </section>
  )
}
