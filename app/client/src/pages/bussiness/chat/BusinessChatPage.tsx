import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { ChatPanel, type ChatContact } from '@/components/chat/ChatPanel'
import { Button } from '@/components/ui/button'
import { DirectionProvider } from '@/components/ui/direction'
import { usePageTitle } from '@/hooks/use-page-title'
import { vendors } from '../HomePageCafes/vendors'
import { Navbar } from '../shoppingCart/Navbar'
import { useCart } from '../shoppingCart/cart-context'
import '@/App.css'
import '../shoppingCart/shopping-cart.css'
import './business-chat.css'

export default function BusinessChatPage() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'ar'
  const direction = i18n.dir(language)
  usePageTitle(t('business.chat.pageTitle'))
  const { submittedOrder } = useCart()
  const [query, setQuery] = useState('')
  const [searchParams] = useSearchParams()
  const requestedContact = searchParams.get('contact')?.trim()
  const orderContacts = submittedOrder?.items.map((item) => item.business) ?? []
  const contactNames = [...new Set([
    ...(requestedContact ? [requestedContact] : []),
    ...orderContacts,
    ...(!requestedContact && !submittedOrder ? vendors.map((vendor) => vendor.name) : []),
  ])]
  const contacts: ChatContact[] = contactNames.map((name) => ({
    id: name, name, city: '', initials: name.slice(0, 2),
  }))
  return (
    <DirectionProvider direction={direction}>
      <div className="business-chat-page shopping-cart-page" dir={direction} lang={language}>
        <Navbar query={query} onQueryChange={setQuery} />
        <main className="business-chat-main">
          <Button nativeButton={false} variant="outline" render={<Link to="/business/home-page-cafes" />}>{t('business.chat.backToStores')}</Button>
          <p className="business-chat-note">{submittedOrder ? t('business.chat.aboutOrder') : t('business.chat.storeConversations')} {contacts.map((contact) => contact.name).join('، ')}</p>
          {contacts.length
            ? <ChatPanel contacts={contacts} viewer="customer" contactQuery={query} />
            : <p role="status">{t('business.chat.noOrder')} <Link to="/business/cart">{t('business.chat.cartLink')}</Link> {t('business.chat.noOrderSuffix')}</p>}
        </main>
      </div>
    </DirectionProvider>
  )
}
