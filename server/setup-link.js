import { hasAdmin, setupKey } from './store.js'

if (hasAdmin()) {
  console.log('Yönetici hesabı zaten kurulu. /admin adresinden giriş yapın.')
} else {
  const base = (process.env.PUBLIC_ORIGIN || 'http://localhost:3000').replace(/\/$/, '')
  console.log(`${base}/admin#kurulum=${setupKey()}`)
}
