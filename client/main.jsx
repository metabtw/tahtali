import React, { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Storefront } from './storefront'
import './fonts.css'
import './storefront.css'

const Admin = lazy(() => import('./admin'))
const isAdmin = /^\/admin\/?$/.test(location.pathname)

createRoot(document.getElementById('root')).render(isAdmin
  ? <Suspense fallback={<p className="page-loader" role="status">Yönetim paneli yükleniyor…</p>}><Admin /></Suspense>
  : <Storefront />)
