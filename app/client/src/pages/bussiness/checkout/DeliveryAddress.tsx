import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Address } from './checkout-types'

type Props = { addresses: Address[]; selected: string; onSelect: (id: string) => void; onAdd: (label: string) => void }

export function DeliveryAddress({ addresses, selected, onSelect, onAdd }: Props) {
  const { t } = useTranslation()
  const [adding, setAdding] = useState(false)
  const [city, setCity] = useState('')
  const [district, setDistrict] = useState('')
  const [street, setStreet] = useState('')
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (![city, district, street].every((value) => value.trim())) return
    onAdd([city, district, street].map((value) => value.trim()).join(' - '))
    setCity(''); setDistrict(''); setStreet(''); setAdding(false)
  }
  return (
    <section className="checkout-address">
      <div className="checkout-section-heading"><Truck aria-hidden="true" /><div><h2>{t('business.checkout.deliveryAddress')}</h2><p>{t('business.checkout.deliveryAddressHelp')}</p></div></div>
      <fieldset><legend>{t('business.checkout.savedAddresses')}</legend>
        {addresses.map((address) => <label className="checkout-option" key={address.id}>
          <input type="radio" name="delivery-address" value={address.id} checked={selected === address.id} onChange={() => onSelect(address.id)} />
          <span>{address.label}</span>
        </label>)}
      </fieldset>
      <Button variant="ghost" onClick={() => setAdding(!adding)} aria-expanded={adding} aria-controls="checkout-new-address">
        <Plus data-icon="inline-start" />{t('business.checkout.addNewAddress')}
      </Button>
      {adding && <form id="checkout-new-address" className="checkout-address-form" onSubmit={save}>
        <label>{t('business.checkout.city')}<input required maxLength={80} value={city} onChange={(event) => setCity(event.target.value)} autoComplete="address-level2" /></label>
        <label>{t('business.checkout.district')}<input required maxLength={80} value={district} onChange={(event) => setDistrict(event.target.value)} autoComplete="address-level3" /></label>
        <label>{t('business.checkout.street')}<input required maxLength={160} value={street} onChange={(event) => setStreet(event.target.value)} autoComplete="street-address" /></label>
        <div><Button type="submit">{t('business.checkout.saveAddress')}</Button><Button type="button" variant="outline" onClick={() => setAdding(false)}>{t('business.checkout.cancel')}</Button></div>
      </form>}
    </section>
  )
}
