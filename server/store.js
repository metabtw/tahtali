import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { createStore } from './store-core.js'

export const storeDir = resolve(process.env.STORE_DIR || '.store')
export const mediaDir = resolve(storeDir, 'media')
mkdirSync(storeDir, { recursive: true, mode: 0o700 })
mkdirSync(mediaDir, { recursive: true })

export const db = new DatabaseSync(resolve(storeDir, 'shop.sqlite'))
chmodSync(resolve(storeDir, 'shop.sqlite'), 0o600)
db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')

function transaction(operation) {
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

export const { getProducts, getSettings, hasAdmin, publicSettings } = createStore(db, transaction)
export { transaction }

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
