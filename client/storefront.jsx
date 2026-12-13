import React, { useCallback, useEffect, useState } from 'react'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, CircleHelp,
  Clock3, Instagram, Wheat, Mail, MapPin, Menu, Phone, Play, Search, ShoppingBag, Plus,
} from 'lucide-react'
import { api, Brand, categoryNames, Dialog, MillMark, money, ProductImage,
  productUrl, Quantity, section, telLink, term } from './ui'
import { Checkout } from './checkout'
import { catalogGroups } from '../shared/categories.js'

const cartKey = 'tahtali-sepet-v1'
const defaultMap = 'https://www.google.com/maps/search/?api=1&query=Tahtal%C4%B1%20Ha%C5%9Fha%C5%9Fc%C4%B1l%C4%B1k%20U%C5%9Fak&query_place_id=ChIJk5_B05x_yBQRn32-WoFOPKE'
const defaultFilmPoster = '/assets/atolye.webp'
const defaultFilm = '/assets/tohumdan-kavanoza.mp4'

function readCart() {
  try {
    const values = JSON.parse(localStorage.getItem(cartKey))
    if (values && typeof values === 'object' && !Array.isArray(values)) {
      return Object.fromEntries(Object.entries(values).filter(([key, value]) => /^[0-9a-f]{16}$/.test(key) && Number.isInteger(value) && value > 0))
    }
  } catch { /* A new cart works without browser storage. */ }
  return {}
}

const navigation = [
  { id: '', label: 'Ana Sayfa' },
  { id: 'urunler', label: 'Ürünler' },
  { id: 'hikayemiz', label: 'Hikâyemiz' },
  { id: 'iletisim', label: 'İletişim' },
]

function Navigation({ active, onNavigate }) {
  return navigation.map(({ id, label }) => <a href={section(id)} key={id}
    className={active === id ? 'nav-active' : undefined}
    aria-current={active === id ? (id ? 'location' : 'page') : undefined}
    onClick={onNavigate}>{label}</a>)
}

function Header({ count, settings, open }) {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const listener = () => setHash(location.hash)
    window.addEventListener('hashchange', listener)
    return () => window.removeEventListener('hashchange', listener)
  }, [])
  const active = location.pathname.startsWith('/urun/') ? 'urunler' : location.pathname === '/' ? hash.replace('#', '').replace('ana-sayfa', '') : null
  const map = settings ? settings.maps : defaultMap
  return <>
    <div className="announcement">
      {map ? <a href={map} target="_blank" rel="noreferrer"><MapPin size={13} /> Uşak Merkez’deki dükkânımıza yol tarifi <ArrowUpRight size={12} /></a>
        : <a href={section('iletisim')}><MapPin size={13} /> Uşak Merkez’deki dükkânımız</a>}
    </div>
    <header className="site-header">
      <div className="shell header-inner">
        <button type="button" className="icon-button mobile-menu" aria-label="Menüyü aç" onClick={() => open('menu')}><Menu size={23} /></button>
        <Brand />
        <nav className="main-nav" aria-label="Ana menü"><Navigation active={active} /></nav>
        <div className="header-actions">
          <button type="button" className="icon-button header-search" aria-label="Ürün ara" onClick={() => open('search')}><Search size={21} strokeWidth={1.65} /></button>
          <span className="header-divider" aria-hidden="true" />
          <button type="button" className="cart-trigger" onClick={() => open('cart')} aria-label={`Sepetim, ${count} ürün`}>
            <ShoppingBag size={21} strokeWidth={1.6} /><span className="cart-label">Sepetim</span><span className="cart-counter">{count}</span>
          </button>
        </div>
      </div>
    </header>
  </>
}

function Hero({ play, image }) {
  return <section id="ana-sayfa" className="hero shell" aria-labelledby="hero-title">
    <div className="hero-content">
      <p className="eyebrow hero-eyebrow"><span /> UŞAK’TA 22 YILDIR</p>
      <h1 id="hero-title">Taş değirmenden <em>sofranıza.</em></h1>
      <p className="hero-description">Uşak’ta öğüttüğümüz haşhaş ezmesi, kendi üretimimiz tahin ve mutfağınız için seçtiğimiz kiler ürünleri.</p>
      <div className="hero-actions">
        <a className="button button-gold" href="#urunler">Ürünleri keşfet <ArrowRight size={17} /></a>
        <button type="button" className="hero-play" onClick={play}><span><Play size={12} fill="currentColor" /></span>Hikâyemizi izle</button>
      </div>
    </div>
    <div className="hero-picture">
      <img src={image || '/assets/kiler-hero.webp'} alt="" fetchPriority="high" />
    </div>
  </section>
}

function Qualities() {
  return <div className="shell qualities">
    <div className="qualities-inner">
      <div className="quality"><span className="quality-icon"><MillMark /></span><div><strong>Taş değirmen</strong><small>Geleneksel haşhaş öğütümü</small></div></div>
      <div className="quality"><span className="quality-icon"><Wheat size={22} strokeWidth={1.45} /></span><div><strong>Hamur işleri için</strong><small>Tane haşhaş ve susam</small></div></div>
      <div className="quality"><span className="quality-icon"><Clock3 size={22} strokeWidth={1.45} /></span><div><strong>22 yıllık tecrübe</strong><small>Uşak’ta üretim</small></div></div>
    </div>
  </div>
}

function ProductCard({ product, add, ordering }) {
  const catalogOnly = Boolean(product.catalog_only)
  const soldOut = !catalogOnly && product.stock === 0
  return <article className="product-card">
    <a className="product-card-image" href={productUrl(product)} tabIndex={-1} aria-hidden="true">
      <ProductImage product={product} loading="lazy" decoding="async" />
      {soldOut && <span className="stock-tag">Tükendi</span>}
    </a>
    <div className="product-card-info">
      <div className="product-card-copy">
        <span className="product-weight">{categoryNames[product.category]}{product.weight ? ` · ${product.weight} g` : ''}</span>
        <h3><a href={productUrl(product)}>{product.name}</a></h3>
        {catalogOnly ? <span className="product-note">Fiyat için bilgi alın</span> : <strong className="product-price">{money(product.price)}</strong>}
      </div>
      {ordering && !catalogOnly && <button className="product-add" aria-label={`${product.name} ${product.weight} g sepete ekle`}
        title="Sepete ekle" type="button" onClick={() => add(product, 1)} disabled={soldOut}><Plus size={20} strokeWidth={1.65} /></button>}
    </div>
  </article>
}

const catalogPageSize = 16

function Catalog({ products, settings, add, status, refresh }) {
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(catalogPageSize)
  const options = Object.entries(catalogGroups).filter(([, group]) => products.some(item => group.categories.includes(item.category)))
  const currentGroup = options.find(([id]) => id === filter)?.[1]
  const filtered = currentGroup ? products.filter(p => currentGroup.categories.includes(p.category)) : products

  function selectFilter(id) {
    setFilter(id)
    setLimit(catalogPageSize)
  }

  return <section id="urunler" className="catalog section-space shell" aria-labelledby="catalog-title">
    <div className="section-heading catalog-heading">
      <h2 id="catalog-title">Tahtalı’nın kileri</h2>
      <p>Haşhaş ezmesinden köy bulguruna, kahvaltı ve mutfak için seçtiklerimiz.</p>
    </div>
    {options.length > 0 && <div className="catalog-toolbar">
      <div className="filters" role="group" aria-label="Ürünleri türe göre filtrele">
        <button type="button" onClick={() => selectFilter('all')} aria-pressed={!currentGroup}>Tümü</button>
        {options.map(([id, group]) => <button type="button" onClick={() => selectFilter(id)} key={id} aria-pressed={filter === id}>{group.name}</button>)}
      </div>
      <span className="catalog-count" role="status">{filtered.length > limit ? `${limit} / ${filtered.length} ürün` : `${filtered.length} ürün`}</span>
    </div>}
    {status === 'loading' && <div className="catalog-grid" aria-label="Ürünler yükleniyor">{[1, 2, 3, 4].map(n => <div className="product-skeleton" key={n} />)}</div>}
    {status === 'error' && <div className="empty-panel"><p>Ürünler şu anda yüklenemedi.</p><button type="button" className="button button-outline" onClick={refresh}>Yeniden dene</button></div>}
    {status === 'ready' && (filtered.length ? <div className="catalog-grid">{filtered.slice(0, limit).map(product => <ProductCard product={product}
      add={add} ordering={settings.orderMode !== 'closed'} key={product.id} />)}</div> : <div className="empty-panel"><p>Şu anda yayında ürün bulunmuyor.</p></div>)}
    {limit < filtered.length && <div className="catalog-more"><button type="button" className="button button-outline"
      onClick={() => setLimit(value => value + catalogPageSize)}>Daha fazla ürün göster <ArrowDown size={16} /></button></div>}
    {filtered.some(p => p.example) && <p className="sample-note">Örnek ürünlerin gramaj ve fiyat bilgileri önizleme amaçlıdır.</p>}
  </section>
}

function Story({ play, settings }) {
  const image = settings?.storyImage
  const poster = settings?.filmPoster
  return <>
    <section className="story-band" id="hikayemiz" aria-labelledby="story-title">
      <div className="shell story-grid">
        <figure className="story-figure"><div className="story-image"><img src={image || '/assets/tas-degirmen.webp'} loading="lazy"
          alt={image ? 'Tahtalı Haşhaşcılık üretim hikâyesinden bir görüntü' : 'Geleneksel taş değirmene tahta kürekle haşhaş tohumu döken eller'} /></div>
          {!image && <figcaption>Geleneksel taş değirmen · Temsili görsel</figcaption>}
        </figure>
        <div className="story-copy">
          <p className="eyebrow muted-eyebrow"><span /> HİKÂYEMİZ</p>
          <h2 id="story-title">22 yıldır<br /><em>aynı taşın başında.</em></h2>
          <p>Tahtalı Haşhaşcılık’ın hikâyesi 22 yıl önce Uşak’ta başladı. O günden beri haşhaş tohumunu geleneksel taş değirmende öğütüyor, ezmeyi katkı maddesi eklemeden kavanoza alıyoruz.</p>
          <p>Taş, taneyi ezerken tohumun kendi yağı ortaya çıkıyor. Ezmenin kıvamı buradan geliyor. Sarı haşhaş daha yumuşak bir tat verirken siyah haşhaş daha koyu renkli ve belirgin aromalı bir ezmeye dönüşüyor.</p>
          <p>Uşak sofralarında haşhaş ezmesi bazen sıcak ekmeğe sürülür, bazen de çörek hamurunun arasına girer. Kahvaltıda pekmezle karıştırmak da bu lezzeti tatmanın bir başka yolu.</p>
          <button type="button" className="text-action" onClick={play}>Taş değirmen filmimizi izle <ArrowRight size={17} /></button>
        </div>
      </div>
    </section>
    <section className="shell film-section" aria-label="Taş değirmen tanıtım filmi">
      <div className="film-cover">
        <img src={poster || defaultFilmPoster} alt="" loading="lazy" />
        <div className="film-copy">
          <button className="film-play" type="button" onClick={play} aria-label="Taş değirmen filmini oynat"><Play size={24} fill="currentColor" /></button>
          <h2>Tohumdan kavanoza</h2>
          <span>Kısa tanıtım filmi</span>
        </div>
      </div>
    </section>
  </>
}

const questions = [
  ['Haşhaş ezmesinin içinde ne var?', 'Ezmelerimizin içeriği haşhaş tohumudur. Sarı ve siyah ezmeler, kendi türlerindeki tohumların geleneksel taş değirmende öğütülmesiyle hazırlanır. Katkı maddesi eklemiyoruz.'],
  ['Haşhaş ezmesini nasıl kullanabilirim?', 'Kızarmış ekmek, bazlama veya katmere sürebilirsiniz. Haşhaşlı çörek ve poğaça içi olarak da kullanabilir, damak tadınıza göre pekmez ya da balla karıştırabilirsiniz.'],
  ['Yüzeye çıkan yağı karıştırmalı mıyım?', 'Haşhaşın kendi yağı zamanla yüzeye çıkabilir. Kullanmadan önce temiz, kuru bir kaşıkla karıştırabilir ve saklama konusunda kavanoz etiketindeki bilgileri takip edebilirsiniz.'],
]

function Questions() {
  return <section className="shell questions" id="sorular" aria-labelledby="faq-title">
    <div>
      <p className="eyebrow muted-eyebrow"><CircleHelp size={15} /> SIK SORULAN SORULAR</p>
      <h2 id="faq-title">Kavanozu açmadan</h2>
    </div>
    <div className="question-list">{questions.map(([question, answer]) => <details key={question}>
      <summary>{question}<ChevronDown size={18} /></summary><p>{answer}</p>
    </details>)}</div>
  </section>
}

function Footer({ settings, policy, hasSampleImages }) {
  const defaultVisuals = !settings?.heroImage || !settings?.storyImage || !settings?.filmPoster || hasSampleImages
  return <footer className="site-footer" id="iletisim">
    <div className="shell footer-grid">
      <div className="footer-intro">
        <Brand footer />
        <p>Uşak’ta 22 yıldır geleneksel taş değirmende öğüttüğümüz katkısız haşhaş ezmesi.</p>
        {settings?.instagram && <a className="footer-social" href={settings.instagram} target="_blank" rel="noreferrer" aria-label="Tahtalı Haşhaşcılık Instagram"><Instagram size={19} /></a>}
      </div>
      <div className="footer-nav">
        <h2>Mağaza</h2>
        <a href={section('urunler')}>Ürünler</a>
        <a href={section('hikayemiz')}>Hikâyemiz</a>
        <a href={section('sorular')}>Sık sorulan sorular</a>
      </div>
      <div className="footer-contact">
        <h2>Dükkânımız</h2>
        <p><MapPin size={17} /> <span>{settings?.address || 'Uşak Merkez, Uşak'}</span></p>
        {settings?.phone && <a href={telLink(settings.phone)}><Phone size={17} />{settings.phone}</a>}
        {settings?.email && <a href={`mailto:${settings.email}`}><Mail size={17} />{settings.email}</a>}
        {settings?.maps && <a className="footer-route" target="_blank" rel="noreferrer" href={settings.maps}>Google Haritalar’da aç <ArrowUpRight size={15}/></a>}
      </div>
    </div>
    <div className="shell footer-bottom">
      <span>© {new Date().getFullYear()} Tahtalı Haşhaşcılık</span>
      {(defaultVisuals || !settings?.storyVideo) && <span className="visual-credit">{defaultVisuals && !settings?.storyVideo
        ? 'Bazı görseller ve tanıtım filmi temsili.'
        : defaultVisuals ? 'Bazı görseller temsili.' : 'Tanıtım filmi temsili.'}</span>}
      <div><button type="button" onClick={() => policy('privacy')}>Gizlilik</button><a href="/admin">Yönetim</a></div>
    </div>
  </footer>
}

function ProductPage({ product, products, settings, add, status }) {
  const [quantity, setQuantity] = useState(1)
  if (status === 'loading') return <p className="page-loader">Ürün yükleniyor…</p>
  if (status === 'error') return <div className="shell empty-panel product-missing"><h1>Ürün yüklenemedi</h1><a className="button button-outline" href={location.pathname}>Yeniden dene</a></div>
  if (!product) return <div className="shell empty-panel product-missing"><h1>Ürün bulunamadı</h1><a className="button button-outline" href="/#urunler">Ürünlere dön</a></div>
  const catalogOnly = Boolean(product.catalog_only)
  const available = !catalogOnly && product.stock > 0 && settings.orderMode !== 'closed'
  const alternatives = products.filter(p => p.id !== product.id)
  const related = [
    ...alternatives.filter(p => p.category === product.category),
    ...alternatives.filter(p => p.category !== product.category),
  ].slice(0, 3)
  return <div className="shell detail-page">
    <a className="back-link" href="/#urunler"><ArrowLeft size={16} /> Tüm ürünler</a>
    <div className="detail-grid">
      <div className="detail-image"><ProductImage product={product}/></div>
      <div className="detail-copy">
        <p className="eyebrow muted-eyebrow">{categoryNames[product.category]}{product.weight ? ` · ${product.weight} g` : ''}</p>
        <h1>{product.name}</h1>
        {!catalogOnly && <strong className="detail-price">{money(product.price)}</strong>}
        <p>{product.description}</p>
        {product.example === 1 && <p className="sample-note">Örnek gramaj ve fiyat.</p>}
        {catalogOnly && <div className="catalog-contact">
          <p>Fiyat, gramaj ve stok bilgisi için dükkânımızla iletişime geçin.</p>
          <a className="button button-dark" href={settings.phone ? telLink(settings.phone) : section('iletisim')}><Phone size={17} /> İletişime geç</a>
        </div>}
        {!catalogOnly && (available ? <div className="detail-buy">
          <Quantity value={quantity} onChange={setQuantity} maximum={product.stock} label={product.name} />
          <button type="button" className="button button-dark" onClick={() => add(product, quantity)}><ShoppingBag size={19} /> Sepete ekle</button>
        </div> : <p className="availability">{product.stock ? 'Mağaza şu anda sipariş almıyor.' : 'Bu ürün şu anda tükendi.'}</p>)}
        {(product.ingredients || product.weight) && <dl className="product-spec">
          {product.ingredients && <div><dt>İçindekiler</dt><dd>{product.ingredients}</dd></div>}
          {product.weight && <div><dt>Net miktar</dt><dd>{product.weight} g</dd></div>}
        </dl>}
      </div>
    </div>
    {related.length > 0 && <section className="related"><h2>Diğer ürünler</h2><div className="product-grid">{related.map(p => <ProductCard
      key={p.id} product={p} add={add} ordering={settings.orderMode !== 'closed'} />)}</div></section>}
  </div>
}

function SearchContent({ products }) {
  const [query, setQuery] = useState('')
  const value = term(query)
  const searchable = text => term(text).replaceAll('ı', 'i').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const found = products.filter(p => searchable(`${p.name} ${p.weight ?? ''} ${categoryNames[p.category]}`).includes(searchable(value))).slice(0, 8)
  return <div className="search-content">
    <label className="search-field"><Search size={20} /><input data-focus type="search" aria-label="Ürün adı veya gramaj" placeholder="Ürün adı veya gramaj ara" value={query}
      onChange={e => setQuery(e.target.value)} /></label>
    <p className="search-caption" aria-live="polite">{value ? `${found.length} sonuç` : 'Ürünler'}</p>
    {found.length ? found.map(p => <a className="search-result" key={p.id} href={productUrl(p)}>
      <ProductImage product={p} /><span>{p.name}<small>{p.catalog_only ? categoryNames[p.category] : `${p.weight} g · ${money(p.price)}`}</small></span><ArrowRight size={17} />
    </a>) : <p className="empty-description">Aramanıza uygun ürün bulunamadı.</p>}
  </div>
}

function CartContent({ lines, settings, change, close, message }) {
  const subtotal = lines.reduce((sum, row) => sum + row.product.price * row.quantity, 0)
  return <div className="cart-content">
    {message && <p className="cart-notice" role="status"><Check size={16} />{message}</p>}
    {lines.length ? <>
      <div className="cart-lines">{lines.map(({ product, quantity }) => <div className="cart-line" key={product.id}>
        <a href={productUrl(product)}><ProductImage product={product} /></a>
        <div className="cart-line-details">
          <a href={productUrl(product)}>{product.name}</a><small>{product.weight} g</small>
          <Quantity value={quantity} maximum={product.stock} onChange={amount => change(product.id, amount)} label={`${product.name} ${product.weight} g`} removable />
        </div>
        <strong>{money(product.price * quantity)}</strong>
      </div>)}</div>
      <div className="cart-bottom">
        <div><span>Ara toplam</span><strong>{money(subtotal)}</strong></div>
        <p>{settings?.orderMode === 'closed' ? 'Mağaza şu anda sipariş almıyor.' : 'Kargo tutarı sipariş adımında hesaplanır.'}</p>
        {settings?.orderMode !== 'closed' && <a className="button button-dark button-full" href="/siparis">Siparişe devam et <ArrowRight size={17} /></a>}
        <button className="cart-continue" type="button" onClick={close}>Alışverişe devam et</button>
      </div>
    </> : <div className="cart-empty"><ShoppingBag size={44} strokeWidth={1.1} /><h3>Sepetiniz henüz boş</h3>
      <p>Ürünleri inceleyip sepetinize ekleyebilirsiniz.</p><a className="button button-dark" href={section('urunler')} onClick={close}>Ürünleri keşfet <ArrowRight size={16} /></a></div>}
  </div>
}

function Policy({ type, settings }) {
  const privacy = type === 'privacy'
  const supplied = privacy ? settings?.privacy : settings?.terms
  return <div className="policy-copy">
    {supplied ? <p>{supplied}</p> : privacy
      ? <p>Önizleme siparişlerinde girilen iletişim ve adres bilgileri kaydedilmez. Sepet içeriği bu tarayıcıda saklanır.</p>
      : <p>Önizleme siparişi deneme amaçlıdır. Ödeme alınmaz ve gönderim yapılmaz.</p>}
    {settings?.seller && <p><strong>Satıcı</strong><br />{settings.seller}<br />{settings.address}{settings.email && <><br />{settings.email}</>}</p>}
  </div>
}

export function Storefront() {
  const [shop, setShop] = useState({ settings: null, products: [] })
  const [status, setStatus] = useState('loading')
  const [cart, setCart] = useState(readCart)
  const [overlay, setOverlay] = useState('')
  const [cartMessage, setCartMessage] = useState('')
  const { products, settings } = shop

  const refresh = useCallback(async (signal) => {
    try {
      const data = await api('/shop', { signal })
      setShop(data)
      setCart(previous => Object.fromEntries(data.products.filter(p => p.stock > 0 && previous[p.id])
        .map(p => [p.id, Math.min(previous[p.id], p.stock)])))
      setStatus('ready')
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('error')
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])
  useEffect(() => {
    const target = document.getElementById(location.hash.slice(1))
    if (target) target.scrollIntoView({ behavior: 'instant' })
  }, [])
  useEffect(() => {
    try { localStorage.setItem(cartKey, JSON.stringify(cart)) } catch { /* Storage is optional. */ }
  }, [cart])

  const lines = products.filter(p => cart[p.id] && p.stock).map(product => ({ product, quantity: Math.min(cart[product.id], product.stock) }))
  const count = lines.reduce((sum, row) => sum + row.quantity, 0)
  function change(id, quantity) {
    setCart(prev => {
      const stock = products.find(p => p.id === id)?.stock || 0
      const next = { ...prev }
      if (quantity > 0 && stock) next[id] = Math.min(stock, quantity)
      else delete next[id]
      return next
    })
    setCartMessage('')
  }
  function add(product, quantity) {
    if (product.catalog_only || !product.stock || settings?.orderMode === 'closed') return
    setCart(prev => ({ ...prev, [product.id]: Math.min(product.stock, (prev[product.id] || 0) + quantity) }))
    setCartMessage((cart[product.id] || 0) + quantity > product.stock ? 'Mevcut stok miktarına ulaştınız.' : 'Ürün sepetinize eklendi.')
    setOverlay('cart')
  }
  function open(name) {
    setCartMessage('')
    setOverlay(name)
  }
  const close = () => setOverlay('')
  const play = () => setOverlay('film')
  const path = location.pathname.replace(/\/$/, '') || '/'
  const product = path.startsWith('/urun/') ? products.find(p => p.slug === path.split('/')[2]) : null
  return <>
    <a className="skip-link" href="#main">İçeriğe geç <ArrowDown size={14} /></a>
    <Header count={count} settings={settings} open={open} />
    <main id="main" tabIndex="-1">
      {path === '/' ? <>
        <Hero play={play} image={settings?.heroImage} /><Qualities />
        <Catalog products={products} settings={settings} add={add} status={status} refresh={refresh} />
        <Story play={play} settings={settings} /><Questions />
      </> : path === '/siparis' ? <Checkout status={status} settings={settings} lines={lines}
        onComplete={() => setCart({})} refresh={refresh} openPolicy={open} /> :
        <ProductPage product={product} products={products} settings={settings} add={add} status={status} />}
    </main>
    <Footer settings={settings} policy={open} hasSampleImages={products.some(p => p.image.startsWith('/assets/'))} />
    {overlay === 'menu' && <Dialog title="Menü" onClose={close} variant="menu-dialog">
      <nav className="mobile-nav" aria-label="Mobil menü"><Navigation onNavigate={close} /><button type="button" onClick={() => open('search')}><Search size={19} /> Ürün ara</button></nav>
    </Dialog>}
    {overlay === 'search' && <Dialog title="Ürün ara" onClose={close}><SearchContent products={products} /></Dialog>}
    {overlay === 'cart' && <Dialog title={`Sepetim (${count})`} onClose={close} variant="cart-dialog">
      <CartContent lines={lines} settings={settings} change={change} close={close} message={cartMessage} />
    </Dialog>}
    {overlay === 'film' && <Dialog title="Tohumdan kavanoza" onClose={close} variant="film-dialog">
      <video controls autoPlay muted playsInline preload="metadata" poster={settings?.filmPoster || defaultFilmPoster}
        src={settings?.storyVideo || defaultFilm} aria-label="Tohumdan kavanoza tanıtım filmi" />
      {!settings?.storyVideo && <p>Tahtalı Haşhaşcılık’ın üretim geleneğini anlatan temsili tanıtım filmi.</p>}
    </Dialog>}
    {['privacy', 'terms'].includes(overlay) && <Dialog title={overlay === 'privacy' ? 'Gizlilik ve kişisel veriler' : 'Satış ve iade koşulları'} onClose={close}>
      <Policy settings={settings} type={overlay} />
    </Dialog>}
  </>
}
