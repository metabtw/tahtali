import express from 'express'
import multer from 'multer'
import { createHash, randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { hashToken } from './store-core.js'
import { categoryNames } from '../shared/categories.js'

const scrypt = promisify(derive)
const sessionCookie = 'tahtali_admin'
const sessionAge = 7 * 24 * 60 * 60 * 1000
const categories = new Set(Object.keys(categoryNames))
const assetFallback = '/assets/ezme-detay.webp'

class InputError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function createApp(store, {
  dev = false, publicOrigin = '', setupKey, saveMedia, readTemplate,
  mountStatic, transformHtml, clientAddress = req => req.ip || 'shop',
}) {
  const { db, getProducts, getSettings, hasAdmin, publicSettings, transaction } = store
  const app = express()
  const indexable = Boolean(publicOrigin && !new URL(publicOrigin).hostname.endsWith('--preview.chatgpt.site'))

  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    if (!dev) {
      res.set('Content-Security-Policy', [
        "default-src 'self'", "img-src 'self' data: https:", "media-src 'self' https:", "style-src 'self' 'unsafe-inline'",
        "object-src 'none'", "base-uri 'none'", "form-action 'self'",
        "frame-ancestors 'self' https://*.chatgpt.site https://chatgpt.com",
      ].join('; '))
    }
    next()
  })
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const origin = req.get('origin')
    const host = req.get('host')
    if (!['GET', 'HEAD'].includes(req.method) && (
      req.get('sec-fetch-site') === 'cross-site' ||
      (origin && ![publicOrigin, `https://${host}`, `http://${host}`].includes(origin))
    )) {
      return next(new InputError('İstek bu mağazaya ait bir sayfadan gönderilmelidir.', 403))
    }
    next()
  })
  app.use('/api', express.json({ limit: '64kb' }))

  function textField(value, label, max, min = 0) {
    const text = typeof value === 'string' ? value.trim() : ''
    if (text.length < min || text.length > max) throw new InputError(`${label} alanını kontrol edin.`)
    return text
  }

  function wholeNumber(value, label, min, max) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new InputError(`${label} için ${min} ile ${max} arasında bir değer girin.`)
    }
    return value
  }

  function emailField(value, required = false) {
    const email = textField(value, 'E-posta', 254, required ? 4 : 0).toLowerCase()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new InputError('Geçerli bir e-posta adresi girin.')
    }
    return email
  }

  function httpsLink(value, label) {
    const link = textField(value, label, 1000)
    if (!link) return ''
    try {
      const url = new URL(link)
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href
    } catch { /* The message below also covers invalid URL syntax. */ }
    throw new InputError(`${label} için https:// ile başlayan bir bağlantı girin.`)
  }

  function mediaLink(value, label, extension) {
    const link = textField(value, label, 1000)
    const internal = /^\/(?:assets|media)\/[a-zA-Z0-9_-]+\.(webp|png|jpe?g|mp4)$/i.exec(link)
    if (internal && extension.test(internal[1])) return link
    return httpsLink(link, label)
  }

  function sameValue(first, second) {
    const hash = value => createHash('sha256').update(value).digest()
    return timingSafeEqual(hash(first), hash(second))
  }

  async function passwordHash(password, salt = randomBytes(16).toString('hex')) {
    const hash = await scrypt(password, salt, 64)
    return `${salt}:${hash.toString('hex')}`
  }

  function sessionToken(req) {
    const raw = req.get('cookie')?.match(/(?:^|;\s*)tahtali_admin=([a-f0-9]{64})(?:;|$)/)?.[1]
    return raw && hashToken(raw)
  }

  function isAdmin(req) {
    const token = sessionToken(req)
    return token && db.prepare('SELECT token FROM sessions WHERE token = ? AND expires > ?').get(token, Date.now())
  }

  function cookieOptions(req) {
    return {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure || req.get('x-forwarded-proto')?.split(',')[0].trim() === 'https' ||
        req.get('origin')?.startsWith('https://') || false,
      path: '/',
    }
  }

  function startSession(req, res) {
    const token = randomBytes(32).toString('hex')
    const now = Date.now()
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now)
    db.prepare('INSERT INTO sessions (token, expires) VALUES (?, ?)').run(hashToken(token), now + sessionAge)
    res.cookie(sessionCookie, token, { ...cookieOptions(req), maxAge: sessionAge })
  }

  function adminOnly(req, res, next) {
    if (!isAdmin(req)) return next(new InputError('Lütfen yönetim paneline giriş yapın.', 401))
    next()
  }

  const attempts = new Map()
  let lastSweep = 0

  function limitAttempts(name, max, interval) {
    return (req, res, next) => {
      const now = Date.now()
      if (now - lastSweep > 60_000) {
        for (const [key, record] of attempts) if (record.expires < now) attempts.delete(key)
        lastSweep = now
      }
      const client = name === 'auth' ? 'admin' : clientAddress(req)
      const key = `${name}:${client}`
      const record = attempts.get(key)
      if (!record || record.expires <= now) {
        attempts.set(key, { count: 1, expires: now + interval })
      } else {
        if (record.count >= max) return next(new InputError('Çok fazla istek gönderildi. Biraz sonra yeniden deneyin.', 429))
        record.count++
      }
      next()
    }
  }

  const authLimit = limitAttempts('auth', 12, 15 * 60_000)
  app.get('/api/shop', (req, res) => {
    res.json({ products: getProducts(), settings: publicSettings() })
  })
  app.get('/api/admin/session', (req, res) => {
    res.json({ authenticated: Boolean(isAdmin(req)), needsSetup: !hasAdmin() })
  })
  app.post('/api/admin/setup', authLimit, async (req, res) => {
    if (hasAdmin()) throw new InputError('Yönetici hesabı zaten kuruldu.', 409)
    const key = textField(req.body?.key, 'Kurulum anahtarı', 100, 1)
    const expected = setupKey()
    if (!expected) throw new InputError('Cloudflare’da yönetici kurulum anahtarı tanımlanmalıdır.', 503)
    if (!sameValue(key, expected)) throw new InputError('Kurulum bağlantısı geçersiz.', 403)
    const email = emailField(req.body?.email, true)
    const password = req.body?.password
    if (typeof password !== 'string' || password.length < 12 || password.length > 160) {
      throw new InputError('Parolanız 12 ile 160 karakter arasında olmalıdır.')
    }
    const hashed = await passwordHash(password)
    transaction(() => {
      if (hasAdmin()) throw new InputError('Yönetici hesabı zaten kuruldu.', 409)
      db.prepare('INSERT INTO admin (id, email, password) VALUES (1, ?, ?)').run(email, hashed)
    })
    startSession(req, res)
    res.status(201).json({ ok: true })
  })
  app.post('/api/admin/login', authLimit, async (req, res) => {
    const email = emailField(req.body?.email, true)
    const password = req.body?.password
    if (typeof password !== 'string' || password.length > 160 || !password.length) {
      throw new InputError('E-posta veya parola geçersiz.', 401)
    }
    const admin = db.prepare('SELECT email, password FROM admin WHERE id = 1').get()
    const computed = await passwordHash(password, admin?.password.split(':')[0] || 'tahtali-invalid-login')
    if (!admin || !sameValue(email, admin.email) || !sameValue(computed, admin.password)) {
      throw new InputError('E-posta veya parola geçersiz.', 401)
    }
    startSession(req, res)
    res.json({ ok: true })
  })
  app.post('/api/admin/logout', (req, res) => {
    const token = sessionToken(req)
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    res.clearCookie(sessionCookie, cookieOptions(req)).json({ ok: true })
  })

  function productFields(body = {}, catalogOnly = false) {
    const category = body.category
    if (!categories.has(category)) throw new InputError('Bir ürün türü seçin.')
    return {
      name: textField(body.name, 'Ürün adı', 100, 2),
      description: textField(body.description, 'Ürün açıklaması', 1600, 4),
      ingredients: textField(body.ingredients, 'İçindekiler', 400, catalogOnly ? 0 : 1),
      category,
      weight: catalogOnly ? 1 : wholeNumber(body.weight, 'Gramaj', 1, 100000),
      price: catalogOnly ? 1 : wholeNumber(body.price, 'Fiyat (kuruş)', 1, 100000000),
      stock: catalogOnly ? 0 : wholeNumber(body.stock, 'Stok', 0, 1000000),
      image: mediaLink(body.image, 'Ürün görseli', /^(?:webp|png|jpe?g)$/i) || assetFallback,
      visible: body.visible === true ? 1 : 0,
    }
  }

  function newSlug(name, id) {
    const base = name.toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').normalize('NFD')
      .replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 75) || 'urun'
    if (!db.prepare('SELECT id FROM products WHERE slug = ?').get(base)) return base
    return `${base}-${id.slice(0, 8)}`
  }

  app.get('/api/admin/dashboard', adminOnly, (req, res) => {
    const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC, rowid DESC').all()
      .map(({ request_key, payment, items, ...order }) => ({ ...order, items: JSON.parse(items) }))
    res.json({ products: getProducts(true), settings: getSettings(), orders })
  })
  app.post('/api/admin/products', adminOnly, (req, res) => {
    const product = productFields(req.body)
    const id = randomBytes(8).toString('hex')
    const slug = newSlug(`${product.name} ${product.weight} g`, id)
    const { name, description, ingredients, category, weight, price, stock, image, visible } = product
    const sort = db.prepare('SELECT COALESCE(MAX(sort), -1) + 1 AS next FROM products').get().next
    db.prepare(`
      INSERT INTO products (id, slug, name, description, ingredients, category, weight, price, stock, image, visible, sort)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, slug, name, description, ingredients, category, weight, price, stock, image, visible, sort)
    res.status(201).json({ id })
  })
  app.put('/api/admin/products/:id', adminOnly, (req, res) => {
    const markReal = req.body.sampleConfirmed === true ? 1 : 0
    transaction(() => {
      const product = db.prepare('SELECT example, catalog_only FROM products WHERE id = ? AND archived = 0').get(req.params.id)
      if (!product) throw new InputError('Ürün bulunamadı.', 404)
      const catalogOnly = product.catalog_only && !markReal ? 1 : 0
      const { name, description, ingredients, category, weight, price, stock, image, visible } = productFields(req.body, Boolean(catalogOnly))
      if (visible && product.example && !markReal && getSettings().orderMode === 'transfer') {
        throw new InputError('Örnek ürünü yayına almak için gramaj, fiyat ve stok bilgisini doğrulayın.')
      }
      db.prepare(`
        UPDATE products SET name = ?, description = ?, ingredients = ?, category = ?,
          weight = ?, price = ?, stock = ?, image = ?, visible = ?, catalog_only = ?, example = CASE WHEN ? = 1 THEN 0 ELSE example END
        WHERE id = ?
      `).run(name, description, ingredients, category, weight, price, stock, image, visible, catalogOnly, markReal, req.params.id)
    })
    res.json({ ok: true })
  })
  app.delete('/api/admin/products/:id', adminOnly, (req, res) => {
    const response = db.prepare('UPDATE products SET archived = 1, visible = 0 WHERE id = ? AND archived = 0').run(req.params.id)
    if (!response.changes) throw new InputError('Ürün bulunamadı.', 404)
    res.json({ ok: true })
  })

  const uploadImage = multer({ limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } })
  const uploadVideo = multer({ limits: { fileSize: 30 * 1024 * 1024, files: 1, fields: 0 } })
  app.post('/api/admin/media', adminOnly, uploadImage.single('image'), async (req, res) => {
    const buffer = req.file?.buffer
    if (!buffer || buffer.length < 16) throw new InputError('Bir ürün fotoğrafı seçin.')
    let extension
    if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) extension = 'png'
    if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) extension = 'jpg'
    if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') extension = 'webp'
    if (!extension) throw new InputError('PNG, JPG veya WebP türünde bir fotoğraf seçin.')
    const filename = `${randomBytes(16).toString('hex')}.${extension}`
    await saveMedia(filename, buffer)
    res.status(201).json({ image: `/media/${filename}` })
  })
  app.post('/api/admin/video', adminOnly, uploadVideo.single('video'), async (req, res) => {
    const buffer = req.file?.buffer
    if (!buffer || buffer.length < 16 || buffer.toString('ascii', 4, 8) !== 'ftyp') {
      throw new InputError('MP4 biçiminde bir tanıtım filmi seçin.')
    }
    const filename = `${randomBytes(16).toString('hex')}.mp4`
    await saveMedia(filename, buffer)
    res.status(201).json({ video: `/media/${filename}` })
  })

  app.put('/api/admin/settings', adminOnly, (req, res) => {
    const body = req.body || {}
    const mode = body.orderMode
    if (!['demo', 'transfer', 'closed'].includes(mode)) throw new InputError('Bir sipariş seçeneği belirleyin.')
    const iban = textField(body.iban, 'IBAN', 38).replace(/\s/g, '').toUpperCase()
    if (iban && (!/^TR\d{24}$/.test(iban) || BigInt(iban.slice(4) + '2927' + iban.slice(2, 4)) % 97n !== 1n)) {
      throw new InputError('TR ile başlayan geçerli bir IBAN girin.')
    }
    const settings = {
      orderMode: mode,
      phone: textField(body.phone, 'Telefon', 40),
      email: emailField(body.email),
      instagram: httpsLink(body.instagram, 'Instagram'),
      address: textField(body.address, 'Adres', 250),
      maps: httpsLink(body.maps, 'Harita'),
      shipping: wholeNumber(body.shipping, 'Kargo ücreti (kuruş)', 0, 10000000),
      freeShipping: wholeNumber(body.freeShipping, 'Ücretsiz kargo sınırı (kuruş)', 0, 100000000),
      seller: textField(body.seller, 'Satıcı unvanı', 180),
      iban,
      account: textField(body.account, 'Hesap sahibi', 160),
      terms: textField(body.terms, 'Satış ve iade koşulları', 10000),
      privacy: textField(body.privacy, 'Kişisel veriler metni', 10000),
      heroImage: mediaLink(body.heroImage, 'Ana sayfa görseli', /^(?:webp|png|jpe?g)$/i),
      storyImage: mediaLink(body.storyImage, 'Hikâye görseli', /^(?:webp|png|jpe?g)$/i),
      filmPoster: mediaLink(body.filmPoster, 'Film kapak görseli', /^(?:webp|png|jpe?g)$/i),
      storyVideo: mediaLink(body.storyVideo, 'Tanıtım filmi', /^mp4$/i),
    }
    if (settings.phone && !/^\+?[\d .()-]{7,40}$/.test(settings.phone)) throw new InputError('Geçerli bir telefon numarası girin.')
    transaction(() => {
      if (mode === 'transfer') {
        if (!['phone', 'email', 'address', 'seller', 'iban', 'account', 'terms', 'privacy'].every(key => settings[key])) {
          throw new InputError('Gerçek siparişler için iletişim, satıcı, banka ve satış koşulları alanlarını doldurun.')
        }
        if (getProducts().some(product => product.example)) {
          throw new InputError('Önce yayındaki örnek ürünleri düzenleyip doğrulayın veya yayından kaldırın.')
        }
      }
      db.prepare('UPDATE settings SET value = ? WHERE id = 1').run(JSON.stringify(settings))
    })
    res.json({ settings })
  })

  function orderReceipt(order) {
    return {
      id: order.id,
      mode: order.mode,
      total: order.total,
      payment: order.payment ? JSON.parse(order.payment) : null,
    }
  }

  app.post('/api/orders', limitAttempts('order', 40, 60_000), (req, res) => {
    const body = req.body || {}
    const requestKey = textField(body.requestKey, 'Sipariş anahtarı', 60, 16)
    if (!/^[a-zA-Z0-9-]+$/.test(requestKey)) throw new InputError('Sipariş anahtarı geçersiz.')
    const previous = db.prepare('SELECT * FROM orders WHERE request_key = ?').get(requestKey)
    if (previous) return res.json({ order: orderReceipt(previous) })

    const settings = getSettings()
    if (settings.orderMode === 'closed') throw new InputError('Mağaza şu anda sipariş almıyor.', 409)
    if (body.mode !== settings.orderMode) {
      throw new InputError('Sipariş seçenekleri değişti. Lütfen sayfayı yenileyin.', 409)
    }
    if (body.accepted !== true) throw new InputError('Devam etmek için sipariş koşullarını onaylayın.')
    const demo = settings.orderMode === 'demo'
    const customer = textField(body.customer, 'Ad soyad', 120, 2)
    const email = emailField(body.email, !demo)
    const phone = textField(body.phone, 'Telefon', 30, demo ? 0 : 10)
    if (phone && !/^\+?[\d .()-]{10,30}$/.test(phone)) throw new InputError('Geçerli bir telefon numarası girin.')
    const city = textField(body.city, 'İl', 50, 2)
    const district = textField(body.district, 'İlçe', 80, 2)
    const address = textField(body.address, 'Teslimat adresi', 400, 8)
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 35) {
      throw new InputError('Lütfen sepetinizi kontrol edin.')
    }
    const received = new Set()
    const order = transaction(() => {
      const concurrent = db.prepare('SELECT * FROM orders WHERE request_key = ?').get(requestKey)
      if (concurrent) return concurrent
      const items = body.items.map(entry => {
        const productId = textField(entry?.id, 'Ürün kodu', 30, 1)
        const quantity = wholeNumber(entry?.quantity, 'Ürün adedi', 1, 20)
        if (received.has(productId)) throw new InputError('Sepette tekrarlanan ürün var.')
        received.add(productId)
        const product = db.prepare(`
          SELECT id, name, weight, price, stock, example FROM products WHERE id = ? AND visible = 1 AND archived = 0 AND catalog_only = 0
        `).get(productId)
        if (!product || (!demo && product.example) || product.stock < quantity) {
          throw new InputError('Bir ürünün stok durumu değişti. Lütfen sepetinizi yenileyin.', 409)
        }
        if (entry.price !== product.price) {
          throw new InputError('Bir ürünün fiyatı değişti. Lütfen sepetinizi yenileyin.', 409)
        }
        if (!demo) db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, productId)
        const { stock, example, ...snapshot } = product
        return { ...snapshot, quantity }
      })
      const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0)
      const shipping = settings.freeShipping && subtotal >= settings.freeShipping ? 0 : settings.shipping
      if (subtotal + shipping !== body.total) {
        throw new InputError('Sipariş toplamı değişti. Lütfen sepetinizi yenileyin.', 409)
      }
      const id = `TH-${randomBytes(5).toString('hex').toUpperCase()}`
      const payment = demo ? '' : JSON.stringify({ iban: settings.iban, account: settings.account })
      db.prepare(`
        INSERT INTO orders (id, request_key, mode, customer, phone, email, city, district, address, items, subtotal, shipping, total, payment)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, requestKey, settings.orderMode, demo ? 'Örnek Müşteri' : customer, demo ? '' : phone,
        demo ? '' : email, demo ? '' : city, demo ? '' : district, demo ? '' : address,
        JSON.stringify(items), subtotal, shipping, subtotal + shipping, payment)
      return { id, mode: settings.orderMode, total: subtotal + shipping, payment }
    })
    res.status(201).json({ order: orderReceipt(order) })
  })

  const nextStatuses = {
    new: ['preparing', 'cancelled'],
    preparing: ['shipped', 'cancelled'],
    shipped: ['completed'],
    completed: [],
    cancelled: [],
  }
  app.put('/api/admin/orders/:id', adminOnly, (req, res) => {
    const { status, tracking = '' } = req.body || {}
    const shipment = textField(tracking, 'Kargo takip numarası', 120)
    transaction(() => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id)
      if (!order) throw new InputError('Sipariş bulunamadı.', 404)
      if (status !== order.status && !nextStatuses[order.status].includes(status)) {
        throw new InputError('Bu sipariş için geçerli bir durum seçin.')
      }
      if (status === 'cancelled' && order.status !== 'cancelled' && order.mode === 'transfer') {
        const restock = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?')
        for (const item of JSON.parse(order.items)) restock.run(item.quantity, item.id)
      }
      db.prepare('UPDATE orders SET status = ?, tracking = ? WHERE id = ?').run(status, shipment, order.id)
    })
    res.json({ ok: true })
  })

  app.use('/api', (req, res, next) => next(new InputError('Bu işlem bulunamadı.', 404)))
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(indexable ? 'User-agent: *\nDisallow: /admin\nDisallow: /siparis\n' : 'User-agent: *\nDisallow: /\n')
  })

  mountStatic?.(app)

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
  }

  app.get(/^(?:\/$|\/admin\/?$|\/siparis\/?$|\/urun\/[^/]+\/?$)/, async (req, res) => {
    const template = await readTemplate(req)
    const slug = req.path.startsWith('/urun/') ? req.path.split('/')[2] : ''
    const product = slug && getProducts().find(item => item.slug === slug)
    const pageTitle = product
      ? `${product.name}${product.weight ? ` ${product.weight} g` : ''} | Tahtalı Haşhaşcılık`
      : req.path.startsWith('/admin')
        ? 'Yönetim Paneli | Tahtalı Haşhaşcılık'
        : req.path.startsWith('/siparis') ? 'Sipariş | Tahtalı Haşhaşcılık' : 'Tahtalı Haşhaşcılık | Uşak Taş Değirmen Haşhaş Ezmesi'
    const description = product?.description || 'Uşak’ta taş değirmende öğüttüğümüz haşhaş ezmelerini, kendi üretimimiz tahini, hamur işi tohumlarını ve kiler ürünlerini keşfedin.'
    const tags = [
      `<title>${escapeHtml(pageTitle)}</title>`,
      `<meta name="description" content="${escapeHtml(description)}">`,
      `<meta property="og:title" content="${escapeHtml(pageTitle)}">`,
      `<meta property="og:description" content="${escapeHtml(description)}">`,
    ]
    if (publicOrigin) {
      const shareImage = product?.image || getSettings().heroImage || '/assets/kiler-hero.webp'
      tags.push(`<meta property="og:image" content="${escapeHtml(new URL(shareImage, publicOrigin).href)}">`)
      tags.push(`<link rel="canonical" href="${escapeHtml(publicOrigin + req.path)}">`)
    }
    if (!indexable || req.path.startsWith('/admin') || req.path.startsWith('/siparis') || (slug && (!product || product.example))) {
      tags.push('<meta name="robots" content="noindex">')
    }
    const html = template.replace('<title>Tahtalı Haşhaşcılık</title>', () => tags.join('\n    '))
    res.set('Cache-Control', 'no-cache').status(slug && !product ? 404 : 200)
      .send(transformHtml ? await transformHtml(req, html) : html)
  })

  app.use((req, res) => res.status(404).type('text/plain').send('Sayfa bulunamadı.'))
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    let status = error instanceof InputError ? error.status : (error.status || 500)
    if (error instanceof multer.MulterError) status = 400
    if (status >= 500) console.error(error)
    const message = error instanceof InputError ? error.message
      : error instanceof multer.MulterError ? (error.field === 'video'
          ? 'En fazla 30 MB boyutunda bir MP4 dosyası yükleyin.'
          : 'En fazla 5 MB boyutunda bir fotoğraf yükleyin.')
        : status >= 500 ? 'Bir sorun oluştu. Lütfen yeniden deneyin.' : 'İstek işlenemedi.'
    if (req.path.startsWith('/api/')) return res.status(status).json({ error: message })
    res.status(status).type('text/plain').send(message)
  })

  return app
}
