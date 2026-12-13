import React, { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Landmark, ShoppingBag } from 'lucide-react'
import { api, Feedback, Field, money, ProductImage, shippingFee } from './ui'

const receiptKey = 'tahtali-siparis'
const pendingKey = 'tahtali-bekleyen-siparis'

function previousReceipt() {
  try {
    const number = new URLSearchParams(location.search).get('siparis')
    const receipt = JSON.parse(sessionStorage.getItem(receiptKey))
    return receipt?.id === number ? receipt : null
  } catch {
    return null
  }
}

function pendingRequest(signature, current) {
  if (current?.signature === signature) return current
  try {
    const pending = JSON.parse(sessionStorage.getItem(pendingKey))
    if (pending?.signature === signature && typeof pending.key === 'string') return pending
  } catch { /* Checkout still works without session storage. */ }
  const pending = { signature, key: crypto.randomUUID() }
  try { sessionStorage.setItem(pendingKey, JSON.stringify(pending)) } catch { /* Retried in this tab. */ }
  return pending
}

function LineSummary({ lines, shipping }) {
  const subtotal = lines.reduce((total, line) => total + line.product.price * line.quantity, 0)
  return <aside className="order-summary">
    <h2>Sipariş özeti</h2>
    <div className="order-summary-items">{lines.map(({ product, quantity }) => <div className="summary-line" key={product.id}>
      <ProductImage product={product} />
      <div><strong>{product.name}</strong><small>{quantity} adet · {product.weight} g</small></div>
      <span>{money(product.price * quantity)}</span>
    </div>)}</div>
    <dl>
      <div><dt>Ara toplam</dt><dd>{money(subtotal)}</dd></div>
      <div><dt>Kargo</dt><dd>{shipping ? money(shipping) : 'Ücretsiz'}</dd></div>
      <div className="summary-total"><dt>Toplam</dt><dd>{money(subtotal + shipping)}</dd></div>
    </dl>
  </aside>
}

function Confirmation({ receipt }) {
  const demo = receipt.mode === 'demo'
  return <section className="shell checkout-page">
    <div className="confirmation">
      <span className="confirmation-icon"><Check size={29} /></span>
      <h1>{demo ? 'Deneme siparişiniz alındı' : 'Siparişiniz alındı'}</h1>
      <p>Sipariş numaranız <strong>{receipt.id}</strong></p>
      {demo ? <p>Bu sipariş önizleme için kaydedildi. Ödeme ve gönderim yapılmayacak.</p> : <>
        <p>Havale veya EFT yaparken açıklama alanına sipariş numaranızı yazın. Ödeme ulaştığında siparişiniz hazırlanmaya başlanır.</p>
        <dl className="bank-details">
          <div><dt>Hesap sahibi</dt><dd>{receipt.payment.account}</dd></div>
          <div><dt>IBAN</dt><dd>{receipt.payment.iban.match(/.{1,4}/g).join(' ')}</dd></div>
          <div><dt>Ödenecek tutar</dt><dd>{money(receipt.total)}</dd></div>
        </dl>
      </>}
      <a className="button button-dark" href="/#urunler">Ürünlere dön <ArrowRight size={17} /></a>
    </div>
  </section>
}

export function Checkout({ status, settings, lines, onComplete, openPolicy, refresh }) {
  const [receipt, setReceipt] = useState(previousReceipt)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const pending = useRef(null)
  if (receipt) return <Confirmation receipt={receipt} />
  if (status === 'loading') return <p className="page-loader">Sipariş bilgileri yükleniyor…</p>
  if (status === 'error') return <div className="shell empty-panel checkout-empty"><h1>Sipariş ekranı yüklenemedi</h1>
    <button className="button button-outline" type="button" onClick={() => refresh()}>Yeniden dene</button>
  </div>
  if (!lines.length || settings.orderMode === 'closed') return <div className="shell empty-panel checkout-empty">
    <ShoppingBag size={36} strokeWidth={1.4} />
    <h1>{lines.length ? 'Mağaza şu anda sipariş almıyor' : 'Sepetiniz boş'}</h1>
    <a className="button button-outline" href="/#urunler">Ürünlere dön <ArrowRight size={16} /></a>
  </div>
  const demo = settings.orderMode === 'demo'
  const subtotal = lines.reduce((total, line) => total + line.product.price * line.quantity, 0)
  const shipping = shippingFee(subtotal, settings)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setMessage('')
    setNeedsRefresh(false)
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (!values.accepted) {
      setMessage('Devam etmek için sipariş koşullarını onaylayın.')
      return
    }
    const items = lines.map(({ product, quantity }) => ({ id: product.id, price: product.price, quantity }))
    pending.current = pendingRequest(JSON.stringify([items, subtotal + shipping, settings.orderMode]), pending.current)
    setBusy(true)
    try {
      const response = await api('/orders', { method: 'POST', body: {
        ...values,
        requestKey: pending.current.key,
        mode: settings.orderMode,
        accepted: Boolean(values.accepted),
        items,
        total: subtotal + shipping,
      } })
      try {
        sessionStorage.setItem(receiptKey, JSON.stringify(response.order))
        sessionStorage.removeItem(pendingKey)
      } catch { /* Receipt is still available on screen. */ }
      history.replaceState(null, '', `/siparis?siparis=${encodeURIComponent(response.order.id)}`)
      setReceipt(response.order)
      onComplete()
      window.scrollTo({ top: 0, behavior: 'instant' })
    } catch (error) {
      setMessage(error.message)
      if (error.status === 409) setNeedsRefresh(true)
    } finally {
      setBusy(false)
    }
  }

  return <section className="shell checkout-page">
    <a className="back-link" href="/#urunler"><ArrowLeft size={16} /> Alışverişe dön</a>
    <h1>Siparişi tamamla</h1>
    {demo && <p className="checkout-demo">Bu ekran önizleme içindir. Örnek bilgilerle sipariş akışını deneyebilirsiniz.</p>}
    <div className="checkout-grid">
      <form className="checkout-form" onSubmit={submit}>
        <h2>Teslimat bilgileri</h2>
        <div className="form-grid">
          <Field label="Ad soyad" wide><input name="customer" autoComplete={demo ? 'off' : 'name'} maxLength={120} minLength={2} required /></Field>
          <Field label={demo ? 'E-posta (isteğe bağlı)' : 'E-posta'}><input name="email" type="email" autoComplete={demo ? 'off' : 'email'} maxLength={254} required={!demo} /></Field>
          <Field label={demo ? 'Telefon (isteğe bağlı)' : 'Telefon'}><input name="phone" type="tel" autoComplete={demo ? 'off' : 'tel'} maxLength={30} required={!demo} /></Field>
          <Field label="İl"><input name="city" autoComplete={demo ? 'off' : 'address-level1'} maxLength={50} minLength={2} required /></Field>
          <Field label="İlçe"><input name="district" autoComplete={demo ? 'off' : 'address-level2'} maxLength={80} minLength={2} required /></Field>
          <Field label="Açık adres" wide><textarea name="address" autoComplete={demo ? 'off' : 'street-address'} rows="3" maxLength={400} minLength={8} required /></Field>
        </div>
        <div className="payment-info">
          <Landmark size={21} />
          <div><strong>{demo ? 'Deneme siparişi' : 'Havale / EFT'}</strong>
            <p>{demo ? 'Ödeme alınmaz ve gönderim yapılmaz.' : 'Banka bilgileri siparişinizi oluşturduğunuzda gösterilir.'}</p></div>
        </div>
        <div className="checkout-consent">
          <label className="check-label"><input name="accepted" type="checkbox" required /><span>{demo
            ? 'Bir deneme siparişi oluşturduğumu anladım.'
            : 'Satış ve iade koşullarını okudum ve kabul ediyorum.'}</span></label>
          {!demo && <div className="checkout-policies">
            <button type="button" onClick={() => openPolicy('terms')}>Satış ve iade koşulları</button>
            <button type="button" onClick={() => openPolicy('privacy')}>Kişisel veriler</button>
          </div>}
        </div>
        <Feedback>{message}</Feedback>
        {needsRefresh && <button type="button" className="button button-outline" onClick={() => {
          setNeedsRefresh(false); setMessage(''); refresh()
        }}>Sepeti güncelle</button>}
        <button type="submit" className="button button-dark order-submit" disabled={busy}>{busy ? 'Sipariş kaydediliyor…'
          : demo ? 'Deneme siparişi oluştur' : 'Ödeme yükümlülüğüyle sipariş ver'} <ArrowRight size={17} /></button>
      </form>
      <LineSummary lines={lines} shipping={shipping} />
    </div>
  </section>
}
