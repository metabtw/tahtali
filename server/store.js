import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

export const storeDir = resolve(process.env.STORE_DIR || '.store')
export const mediaDir = resolve(storeDir, 'media')
mkdirSync(storeDir, { recursive: true, mode: 0o700 })
mkdirSync(mediaDir, { recursive: true })

export const db = new DatabaseSync(resolve(storeDir, 'shop.sqlite'))
chmodSync(resolve(storeDir, 'shop.sqlite'), 0o600)
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    ingredients TEXT NOT NULL,
    category TEXT NOT NULL,
    weight INTEGER NOT NULL CHECK (weight > 0),
    price INTEGER NOT NULL CHECK (price > 0),
    stock INTEGER NOT NULL CHECK (stock >= 0),
    image TEXT NOT NULL,
    visible INTEGER NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0,
    example INTEGER NOT NULL DEFAULT 0,
    sort INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    email TEXT NOT NULL,
    password TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    request_key TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'new',
    mode TEXT NOT NULL,
    customer TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    city TEXT NOT NULL,
    district TEXT NOT NULL,
    address TEXT NOT NULL,
    items TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    shipping INTEGER NOT NULL,
    total INTEGER NOT NULL,
    tracking TEXT NOT NULL DEFAULT '',
    payment TEXT NOT NULL DEFAULT ''
  );
`)

export const defaultSettings = {
  orderMode: 'demo',
  phone: '+90 545 403 51 78',
  email: '',
  instagram: 'https://www.instagram.com/tahtalihashascilik/',
  address: 'Mehmet Akif Ersoy Mah., 1. Tunç Sk., Uşak Merkez',
  maps: 'https://www.google.com/maps/search/?api=1&query=Tahtal%C4%B1%20Ha%C5%9Fha%C5%9Fc%C4%B1l%C4%B1k%20U%C5%9Fak&query_place_id=ChIJk5_B05x_yBQRn32-WoFOPKE',
  shipping: 6990,
  freeShipping: 75000,
  seller: '',
  iban: '',
  account: '',
  terms: '',
  privacy: '',
  heroImage: '',
  storyImage: '',
  filmPoster: '',
  storyVideo: '',
}

const examples = [
  ['sari-hashas-ezmesi-350-g', 'Sarı Haşhaş Ezmesi', 'Sarı haşhaşın yumuşak tadı, taş değirmenden gelen yoğun kıvamla buluşur. Kahvaltıda ekmeğe sürebilir, haşhaşlı çöreklerinizde kullanabilirsiniz.', 'Sarı haşhaş tohumu', 'sari', 350, 19500, 24, '/assets/sari-350.webp'],
  ['sari-hashas-ezmesi-700-g', 'Sarı Haşhaş Ezmesi', 'Taş değirmende öğüttüğümüz sarı haşhaş ezmesinin büyük kavanozu. Özellikle börek, katmer ve çörek harçlarına yakışır.', 'Sarı haşhaş tohumu', 'sari', 700, 34500, 18, '/assets/sari-700.webp'],
  ['siyah-hashas-ezmesi-350-g', 'Siyah Haşhaş Ezmesi', 'Siyah haşhaş tohumunun belirgin aroması ve koyu rengi. Kızarmış ekmekte, pekmezle birlikte veya hamur işlerinde deneyebilirsiniz.', 'Siyah haşhaş tohumu', 'siyah', 350, 21500, 16, '/assets/siyah-350.webp'],
]

export function transaction(operation) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = operation()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

transaction(() => {
  if (db.prepare('SELECT id FROM settings WHERE id = 1').get()) return
  db.prepare('INSERT INTO settings (id, value) VALUES (1, ?)').run(JSON.stringify(defaultSettings))
  const insert = db.prepare(`
    INSERT INTO products (id, slug, name, description, ingredients, category, weight, price, stock, image, visible, example, sort)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
  `)
  examples.forEach((p, i) => insert.run(randomBytes(8).toString('hex'), ...p, i))
})

export function getSettings() {
  const saved = db.prepare('SELECT value FROM settings WHERE id = 1').get()
  return { ...defaultSettings, ...JSON.parse(saved.value) }
}

export function publicSettings() {
  const { iban, account, ...settings } = getSettings()
  return settings
}

export function getProducts(admin = false) {
  const result = db.prepare(`
    SELECT * FROM products WHERE archived = 0 ${admin ? '' : 'AND visible = 1'}
    ORDER BY sort, slug
  `).all()
  return admin ? result : result.map(({ stock, archived, sort, ...product }) => ({ ...product, stock: Math.min(stock, 20) }))
}

export function hasAdmin() {
  return Boolean(db.prepare('SELECT id FROM admin WHERE id = 1').get())
}

export function setupKey() {
  const keyFile = resolve(storeDir, 'admin-setup-key')
  try {
    return readFileSync(keyFile, 'utf8').trim()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const generated = randomBytes(24).toString('base64url')
  try {
    writeFileSync(keyFile, generated, { flag: 'wx', mode: 0o600 })
    return generated
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    return readFileSync(keyFile, 'utf8').trim()
  }
}

export function hashToken(value) {
  return createHash('sha256').update(value).digest('hex')
}
