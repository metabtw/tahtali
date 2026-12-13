import React, { useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowUpRight, ClipboardList, ImagePlus, LogOut, Package, Pencil, Plus, Search, Settings, Trash2,
} from 'lucide-react'
import { api, Brand, categoryNames, Dialog, Feedback, Field, money, ProductImage, productUrl, term } from './ui'
import './admin.css'

const blank = {
  name: '', description: '', ingredients: '', category: 'sari', weight: '', price: '', stock: '', image: '', visible: 1,
}
const cents = value => Math.round(Number(String(value).replace(',', '.')) * 100)
const accountKey = () => new URLSearchParams(location.hash.slice(1)).get('kurulum') || ''
const studioMedia = [
  ['heroImage', 'Ana sayfa kapak görseli', 'image'],
  ['storyImage', 'Hikâye görseli', 'image'],
  ['filmPoster', 'Film kapak görseli', 'image'],
  ['storyVideo', 'Tanıtım filmi', 'video'],
]
const orderStatuses = {
  new: 'Yeni',
  preparing: 'Hazırlanıyor',
  shipped: 'Kargoda',
  completed: 'Tamamlandı',
  cancelled: 'İptal edildi',
}
const transitions = {
  new: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
}
const statusName = (status, mode) => status === 'new' && mode === 'transfer' ? 'Havale bekliyor' : orderStatuses[status]
const timestamp = date => new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' })
  .format(new Date(date.replace(' ', 'T') + 'Z'))

async function uploadMedia(file, kind) {
  const body = new FormData()
  body.append(kind, file)
  const result = await api(kind === 'video' ? '/admin/video' : '/admin/media', { method: 'POST', body })
  return result[kind]
}

function Login({ needsSetup, onLogin }) {
  const [key] = useState(accountKey)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await api(needsSetup ? '/admin/setup' : '/admin/login', { method: 'POST', body: { ...body, key } })
      if (needsSetup) history.replaceState(null, '', '/admin')
      onLogin()
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }
  return <main className="admin-login">
    <div className="admin-login-photo" aria-hidden="true" />
    <div className="login-side">
      <div className="login-content">
        <Brand /><p className="eyebrow muted-eyebrow">TAHTALI MAĞAZA YÖNETİMİ</p>
        <h1>{needsSetup ? 'Yönetici hesabı oluştur' : 'Yönetim paneli'}</h1>
        {needsSetup && !key ? <p className="login-help">Hesabınızı oluşturmak için size verilen tek kullanımlık kurulum bağlantısını açın.</p> :
          <form onSubmit={submit}>
            <Field label="E-posta"><input autoComplete="username" name="email" type="email" maxLength={254} required /></Field>
            <Field label="Parola" hint={needsSetup ? 'En az 12 karakter.' : undefined}>
              <input name="password" type="password" autoComplete={needsSetup ? 'new-password' : 'current-password'} minLength={needsSetup ? 12 : 1} maxLength={160} required />
            </Field>
            <Feedback>{error}</Feedback>
            <button className="button button-dark button-full" type="submit" disabled={busy}>
              {busy ? 'İşlem yapılıyor…' : needsSetup ? 'Hesabı oluştur' : 'Giriş yap'}
            </button>
          </form>}
        <a className="back-link" href="/"><ArrowLeft size={16} /> Mağazaya dön</a>
      </div>
    </div>
  </main>
}

function ProductEditor({ product, onClose, onSaved }) {
  const [image, setImage] = useState(product?.image || '')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [confirmCatalog, setConfirmCatalog] = useState(false)
  const form = product || blank
  const needsSaleDetails = !product?.catalog_only || confirmCatalog

  async function uploadImage(event) {
    const file = event.target.files[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      setImage(await uploadMedia(file, 'image'))
    } catch (error) {
      setError(error.message)
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const body = { ...values, image, weight: Number(values.weight), price: cents(values.price),
      stock: Number(values.stock), visible: Boolean(values.visible), sampleConfirmed: Boolean(values.sampleConfirmed) }
    try {
      await api(product ? `/admin/products/${product.id}` : '/admin/products', { method: product ? 'PUT' : 'POST', body })
      onSaved(product ? 'Ürün kaydedildi.' : 'Yeni ürün eklendi.')
    } catch (error) {
      setError(error.message)
      setBusy(false)
    }
  }

  return <Dialog title={product ? 'Ürünü düzenle' : 'Yeni ürün ekle'} onClose={onClose} variant="admin-editor">
    <form className="admin-dialog-form" onSubmit={save}>
      {Boolean(product?.catalog_only) && <label className="check-label"><input type="checkbox" name="sampleConfirmed"
        checked={confirmCatalog} onChange={event => setConfirmCatalog(event.target.checked)} /><span>Gramajı, fiyatı, stoğu ve içeriği girerek ürünü satışa aç</span></label>}
      <div className="form-grid">
        <Field label="Ürün adı" wide><input name="name" defaultValue={form.name} required minLength={2} maxLength={100} /></Field>
        <Field label="Kategori"><select name="category" defaultValue={form.category}>{Object.entries(categoryNames).map(([value, text]) => <option value={value} key={value}>{text}</option>)}</select></Field>
        <Field label="Gramaj (g)"><input type="number" name="weight" defaultValue={form.weight ?? ''} min="1" max="100000" step="1" required={needsSaleDetails} disabled={!needsSaleDetails} /></Field>
        <Field label="Fiyat (TL)"><input type="number" name="price" defaultValue={form.price ? form.price / 100 : ''} min=".01" max="1000000" step=".01" required={needsSaleDetails} disabled={!needsSaleDetails} /></Field>
        <Field label="Stok (adet)"><input type="number" name="stock" defaultValue={product?.catalog_only ? '' : form.stock} min="0" max="1000000" step="1" required={needsSaleDetails} disabled={!needsSaleDetails} /></Field>
        <Field label="Açıklama" wide><textarea name="description" rows="3" defaultValue={form.description} minLength={4} maxLength={1600} required /></Field>
        <Field label="İçindekiler" wide><input name="ingredients" defaultValue={form.ingredients} maxLength={400} required={needsSaleDetails} /></Field>
      </div>
      <div className="image-editor">
        <div className="image-preview">
          {/^(\/assets\/|\/media\/|https:\/\/)/.test(image) ? <ProductImage product={{ image, name: form.name || 'Ürün görseli', weight: form.weight || '' }} /> : <ImagePlus size={26} strokeWidth={1.45} />}
        </div>
        <div>
          <label className="upload-label"><ImagePlus size={16} /> {uploading ? 'Fotoğraf yükleniyor…' : 'Fotoğraf yükle'}
            <input type="file" aria-label="Ürün fotoğrafı seç" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={uploadImage} />
          </label>
          <Field label="veya görsel bağlantısı"><input aria-label="Görsel bağlantısı" value={image} onChange={e => setImage(e.target.value)} maxLength={1000} placeholder="https://…" /></Field>
        </div>
      </div>
      <label className="check-label"><input type="checkbox" name="visible" defaultChecked={Boolean(form.visible)} /><span>Ürünü mağazada göster</span></label>
      {product?.example === 1 && <label className="check-label"><input type="checkbox" name="sampleConfirmed" /><span>Gramajı, fiyatı ve stok bilgisini doğruladım.</span></label>}
      <Feedback>{error}</Feedback>
      <div className="dialog-actions">
        <button className="button button-outline" type="button" onClick={onClose} disabled={busy}>Vazgeç</button>
        <button className="button button-dark" type="submit" disabled={busy || uploading}>{busy ? 'Kaydediliyor…' : 'Ürünü kaydet'}</button>
      </div>
    </form>
  </Dialog>
}

function DeleteProduct({ product, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function confirm() {
    setError('')
    setBusy(true)
    try {
      await api(`/admin/products/${product.id}`, { method: 'DELETE' })
      onSaved('Ürün mağazadan silindi.')
    } catch (error) {
      setError(error.message)
      setBusy(false)
    }
  }
  return <Dialog title="Ürünü sil" onClose={onClose}>
    <div className="admin-dialog-form">
      <p><strong>{product.name}{product.weight ? ` · ${product.weight} g` : ''}</strong> mağazadan kaldırılsın mı?</p>
      <Feedback>{error}</Feedback>
      <div className="dialog-actions">
        <button className="button button-outline" type="button" onClick={onClose}>Vazgeç</button>
        <button className="button button-delete" type="button" disabled={busy} onClick={confirm}>{busy ? 'Siliniyor…' : 'Ürünü sil'}</button>
      </div>
    </div>
  </Dialog>
}

function Products({ products, edit, remove, create }) {
  const [query, setQuery] = useState('')
  const filtered = products.filter(product => term(`${product.name} ${product.weight ?? ''} ${categoryNames[product.category]}`).includes(term(query)))
  return <section className="admin-panel">
    <div className="admin-panel-head">
      <div><h2>Ürünler</h2><p>Mağazadaki ürünleri, fiyatları ve stokları düzenleyin.</p></div>
      <button className="button button-dark" type="button" onClick={create}><Plus size={18} /> Yeni ürün ekle</button>
    </div>
    {products.length > 0 && <label className="admin-search"><Search size={17} /><input placeholder="Ürün ara" aria-label="Ürün ara"
      type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>}
    {filtered.length ? <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>Ürün</th><th>Fiyat</th><th>Stok</th><th>Durum</th><th><span className="screen-reader">İşlemler</span></th></tr></thead>
      <tbody>{filtered.map(product => <tr key={product.id}>
        <td><div className="admin-product-cell"><ProductImage product={product} /><div><strong>{product.name}</strong>
          <small>{product.weight ? `${product.weight} g · ` : ''}{categoryNames[product.category]}{product.example === 1 ? ' · Örnek ürün' : ''}</small></div></div></td>
        <td data-label="Fiyat">{product.catalog_only ? '—' : money(product.price)}</td><td data-label="Stok">{product.catalog_only ? '—' : product.stock}</td>
        <td data-label="Durum"><span className={`admin-status ${product.visible ? 'status-live' : ''}`}>{product.visible ? (product.catalog_only ? 'Katalogda' : 'Yayında') : 'Gizli'}</span></td>
        <td><div className="table-actions">
          {Boolean(product.visible) && <a className="icon-button" href={productUrl(product)} aria-label={`${product.name}${product.weight ? ` ${product.weight} g` : ''} ürünü göster`} title="Mağazada gör"><ArrowUpRight size={17} /></a>}
          <button className="icon-button" type="button" title="Düzenle" aria-label={`${product.name}${product.weight ? ` ${product.weight} g` : ''} düzenle`} onClick={() => edit(product)}><Pencil size={17} /></button>
          <button className="icon-button danger-icon" type="button" title="Sil" aria-label={`${product.name}${product.weight ? ` ${product.weight} g` : ''} sil`} onClick={() => remove(product)}><Trash2 size={17} /></button>
        </div></td>
      </tr>)}</tbody>
    </table></div> : <div className="admin-empty"><Package size={33} strokeWidth={1.3} /><p>{query ? 'Aramanıza uygun ürün bulunamadı.' : 'Henüz ürün eklenmedi.'}</p></div>}
  </section>
}

function OrderEditor({ order, onClose, onSaved }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await api(`/admin/orders/${order.id}`, { method: 'PUT', body })
      onSaved('Sipariş güncellendi.')
    } catch (error) {
      setError(error.message)
      setBusy(false)
    }
  }
  return <Dialog title={`Sipariş ${order.id}`} onClose={onClose} variant="admin-editor">
    <form className="admin-dialog-form" onSubmit={save}>
      <p className="admin-order-time">{timestamp(order.created_at)}{order.mode === 'demo' && ' · Deneme siparişi'}</p>
      {order.mode === 'transfer' && <div className="customer-box">
        <strong>{order.customer}</strong><span>{order.phone} · {order.email}</span>
        <span>{order.address} · {order.district}, {order.city}</span>
      </div>}
      <div className="order-detail-lines">
        {order.items.map(item => <p key={item.id}><span>{item.quantity} × {item.name} · {item.weight} g</span><strong>{money(item.price * item.quantity)}</strong></p>)}
        <p><span>Kargo</span><strong>{money(order.shipping)}</strong></p>
        <p><strong>Toplam</strong><strong>{money(order.total)}</strong></p>
      </div>
      <div className="form-grid">
        <Field label="Sipariş durumu"><select name="status" defaultValue={order.status}>
          {[order.status, ...transitions[order.status]].map(status => <option key={status} value={status}>
            {status === 'preparing' && order.status === 'new' && order.mode === 'transfer' ? 'Ödeme alındı · hazırlanıyor' : statusName(status, order.mode)}</option>)}
        </select></Field>
        <Field label="Kargo takip numarası"><input name="tracking" defaultValue={order.tracking} maxLength={120} /></Field>
      </div>
      <Feedback>{error}</Feedback>
      <div className="dialog-actions"><button className="button button-outline" type="button" onClick={onClose}>Kapat</button>
        <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Durumu kaydet'}</button></div>
    </form>
  </Dialog>
}

function Orders({ orders, onOpen }) {
  return <section className="admin-panel">
    <div className="admin-panel-head"><div><h2>Siparişler</h2><p>Siparişleri inceleyin ve teslimat durumunu güncelleyin.</p></div></div>
    {orders.length ? <div className="admin-table-wrap"><table className="admin-table orders-table">
      <thead><tr><th>Sipariş</th><th>Tarih</th><th>Toplam</th><th>Durum</th><th><span className="screen-reader">İşlemler</span></th></tr></thead>
      <tbody>{orders.map(order => <tr key={order.id}>
        <td><strong>{order.id}</strong><small className="order-type">{order.mode === 'demo' ? 'Deneme siparişi' : order.customer}</small></td>
        <td data-label="Tarih">{timestamp(order.created_at)}</td>
        <td data-label="Toplam">{money(order.total)}</td>
        <td data-label="Durum"><span className="admin-status">{statusName(order.status, order.mode)}</span></td>
        <td><button className="admin-inline-action" type="button" onClick={() => onOpen(order)} aria-label={`${order.id} siparişini aç`}>İncele <ArrowUpRight size={15} /></button></td>
      </tr>)}</tbody>
    </table></div> : <div className="admin-empty"><ClipboardList size={35} strokeWidth={1.3} /><p>Henüz sipariş alınmadı.</p></div>}
  </section>
}

function ShopSettings({ settings, onSaved }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState('')
  const [media, setMedia] = useState(() => Object.fromEntries(studioMedia.map(([key]) => [key, settings[key] || ''])))

  async function selectMedia(event, key, kind) {
    const file = event.target.files[0]
    if (!file) return
    setUploading(key)
    setError('')
    try {
      const url = await uploadMedia(file, kind)
      setMedia(current => ({ ...current, [key]: url }))
    } catch (error) {
      setError(error.message)
    } finally {
      event.target.value = ''
      setUploading('')
    }
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const body = { ...values, shipping: cents(values.shipping), freeShipping: cents(values.freeShipping) }
    try {
      await api('/admin/settings', { method: 'PUT', body })
      onSaved('Mağaza ayarları kaydedildi.')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }
  return <section className="admin-panel">
    <div className="admin-panel-head"><div><h2>Mağaza ayarları</h2><p>İletişim, kargo ve ödeme bilgilerini yönetin.</p></div></div>
    <form className="settings-form" onSubmit={save}>
      <div className="settings-section">
        <h3>İletişim</h3>
        <div className="form-grid">
          <Field label="Telefon"><input name="phone" type="tel" defaultValue={settings.phone} maxLength={40} /></Field>
          <Field label="E-posta"><input name="email" type="email" defaultValue={settings.email} maxLength={254} /></Field>
          <Field label="Dükkân adresi" wide><input name="address" defaultValue={settings.address} maxLength={250} /></Field>
          <Field label="Google Haritalar bağlantısı"><input name="maps" type="url" defaultValue={settings.maps} maxLength={1000} /></Field>
          <Field label="Instagram bağlantısı"><input name="instagram" type="url" defaultValue={settings.instagram} maxLength={1000} /></Field>
        </div>
      </div>
      <div className="settings-section">
        <h3>Sipariş ve kargo</h3>
        <div className="form-grid">
          <Field label="Sipariş modu" wide><select name="orderMode" defaultValue={settings.orderMode}>
            <option value="demo">Önizleme · deneme siparişleri</option><option value="transfer">Gerçek sipariş · havale / EFT</option><option value="closed">Siparişler kapalı</option>
          </select></Field>
          <Field label="Kargo ücreti (TL)"><input name="shipping" type="number" min="0" max="100000" step=".01" defaultValue={settings.shipping / 100} required /></Field>
          <Field label="Ücretsiz kargo alt sınırı (TL)" hint="0 girerseniz ücretsiz kargo sınırı uygulanmaz."><input name="freeShipping" type="number" min="0" max="1000000" step=".01" defaultValue={settings.freeShipping / 100} required /></Field>
        </div>
      </div>
      <div className="settings-section">
        <h3>Satıcı ve banka bilgileri</h3>
        <div className="form-grid">
          <Field label="Satıcı unvanı" wide><input name="seller" defaultValue={settings.seller} maxLength={180} /></Field>
          <Field label="Hesap sahibi"><input name="account" defaultValue={settings.account} maxLength={160} /></Field>
          <Field label="IBAN"><input name="iban" defaultValue={settings.iban} maxLength={38} placeholder="TR…" /></Field>
          <Field label="Satış ve iade koşulları" wide><textarea name="terms" rows="4" defaultValue={settings.terms} maxLength={10000} /></Field>
          <Field label="Gizlilik ve kişisel veriler metni" wide><textarea name="privacy" rows="4" defaultValue={settings.privacy} maxLength={10000} /></Field>
        </div>
      </div>
      <div className="settings-section">
        <h3>Mağaza görselleri ve filmi</h3>
        <p className="media-hint">Kendi çekimlerinizi yükleyebilir veya bir dosya bağlantısı girebilirsiniz. Boş alanlarda hazır tanıtım içeriği görünür.</p>
        <div className="form-grid">
          {studioMedia.map(([key, label, kind]) => <div className="store-media" key={key}>
            <Field label={label}><input name={key} value={media[key]} maxLength={1000}
              onChange={e => setMedia(current => ({ ...current, [key]: e.target.value }))} placeholder="https://…" /></Field>
            <label className="upload-label"><ImagePlus size={15} /> {uploading === key ? 'Yükleniyor…' : kind === 'video' ? 'MP4 yükle' : 'Fotoğraf yükle'}
              <input type="file" aria-label={`${label} dosyası seç`} accept={kind === 'video' ? 'video/mp4' : 'image/jpeg,image/png,image/webp'}
                disabled={Boolean(uploading) || busy} onChange={e => selectMedia(e, key, kind)} /></label>
            <small>{kind === 'video' ? 'En fazla 30 MB' : 'JPG, PNG, WebP · En fazla 5 MB'}</small>
          </div>)}
        </div>
      </div>
      <Feedback>{error}</Feedback>
      <button className="button button-dark" type="submit" disabled={busy || Boolean(uploading)}>{busy ? 'Kaydediliyor…' : 'Ayarları kaydet'}</button>
    </form>
  </section>
}

const tabs = [
  ['products', 'Ürünler', Package],
  ['orders', 'Siparişler', ClipboardList],
  ['settings', 'Mağaza ayarları', Settings],
]

export default function Admin() {
  const [session, setSession] = useState(null)
  const [shop, setShop] = useState(null)
  const [tab, setTab] = useState('products')
  const [modal, setModal] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    api('/admin/session').then(setSession).catch(error => setError(error.message))
  }, [])
  async function loadDashboard() {
    setError('')
    try {
      setShop(await api('/admin/dashboard'))
    } catch (error) {
      if (error.status === 401) {
        setSession({ authenticated: false, needsSetup: false })
        setShop(null)
      } else setError(error.message)
    }
  }
  useEffect(() => {
    if (session?.authenticated) loadDashboard()
  }, [session?.authenticated])
  async function exit() {
    try {
      await api('/admin/logout', { method: 'POST' })
      setShop(null)
      setModal(null)
      setMessage('')
      setSession({ authenticated: false, needsSetup: false })
    } catch (error) {
      setError(error.message)
    }
  }
  function saved(text) {
    setModal(null)
    setMessage(text)
    loadDashboard()
  }
  if (!session) return error ? <div className="shell empty-panel checkout-empty"><Feedback>{error}</Feedback>
    <a className="button button-outline" href="/admin">Yeniden dene</a></div> : <p className="page-loader">Yönetim paneli yükleniyor…</p>
  if (!session.authenticated) return <Login needsSetup={session.needsSetup}
    onLogin={() => setSession({ authenticated: true, needsSetup: false })} />

  const live = shop?.products.filter(p => p.visible).length || 0
  const openOrders = shop?.orders.filter(o => ['new', 'preparing', 'shipped'].includes(o.status)).length || 0
  return <div className="admin-shell">
    <header className="admin-header"><div className="admin-width admin-header-inner"><Brand />
      <div><a className="back-link" href="/">Mağazaya git <ArrowUpRight size={17} /></a>
        <button type="button" className="button button-outline" onClick={exit}><LogOut size={17} /> Çıkış yap</button></div>
    </div></header>
    <main className="admin-width admin-content">
      <div className="admin-heading"><h1>Yönetim paneli</h1>
        {shop && <span className="admin-mode">{({ demo: 'Önizleme modu', transfer: 'Havale / EFT açık', closed: 'Siparişler kapalı' })[shop.settings.orderMode]}</span>}
      </div>
      {shop && <div className="admin-stats">
        <div><Package size={20} /><strong>{shop.products.length}</strong><span>Toplam ürün</span></div>
        <div><ArrowUpRight size={20} /><strong>{live}</strong><span>Yayındaki ürün</span></div>
        <div><ClipboardList size={20} /><strong>{openOrders}</strong><span>Açık sipariş</span></div>
      </div>}
      <nav className="admin-tabs" aria-label="Yönetim bölümleri">{tabs.map(([id, label, Icon]) => <button
        key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setMessage('') }}><Icon size={17}/>{label}</button>)}</nav>
      <Feedback>{error}</Feedback>
      <Feedback type="success">{message}</Feedback>
      {!shop && !error && <p className="page-loader">Mağaza verileri yükleniyor…</p>}
      {!shop && error && <button type="button" className="button button-outline" onClick={loadDashboard}>Yeniden dene</button>}
      {shop && tab === 'products' && <Products products={shop.products}
        create={() => setModal({ type: 'edit' })} edit={product => setModal({ type: 'edit', product })}
        remove={product => setModal({ type: 'delete', product })} />}
      {shop && tab === 'orders' && <Orders orders={shop.orders} onOpen={order => setModal({ type: 'order', order })} />}
      {shop && tab === 'settings' && <ShopSettings settings={shop.settings} onSaved={saved} />}
    </main>
    {modal?.type === 'edit' && <ProductEditor product={modal.product} onClose={() => setModal(null)} onSaved={saved} />}
    {modal?.type === 'delete' && <DeleteProduct product={modal.product} onClose={() => setModal(null)} onSaved={saved} />}
    {modal?.type === 'order' && <OrderEditor order={modal.order} onClose={() => setModal(null)} onSaved={saved} />}
  </div>
}
