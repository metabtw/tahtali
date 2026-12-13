import React, { cloneElement, useEffect, useId, useRef } from 'react'
import { Minus, Plus, X } from 'lucide-react'

export const categoryNames = { sari: 'Sarı Haşhaş', siyah: 'Siyah Haşhaş', set: 'Setler', diger: 'Diğer' }
const currency = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })
export const money = cents => currency.format(cents / 100)
export const productUrl = product => `/urun/${product.slug}`
export const term = value => value.trim().toLocaleLowerCase('tr-TR')
export const section = id => location.pathname === '/' ? (id ? `#${id}` : '#ana-sayfa') : (id ? `/#${id}` : '/')
export const telLink = phone => `tel:${phone.replace(/[^+\d]/g, '')}`
export const shippingFee = (subtotal, settings) => settings.freeShipping > 0 && subtotal >= settings.freeShipping ? 0 : settings.shipping

export async function api(path, { method = 'GET', body, signal } = {}) {
  const form = body instanceof FormData
  const response = await fetch(`/api${path}`, {
    method,
    headers: body && !form ? { 'Content-Type': 'application/json' } : undefined,
    body: body && !form ? JSON.stringify(body) : body,
    signal,
  })
  const data = await response.json()
  if (!response.ok) {
    const error = new Error(data.error || 'İşlem tamamlanamadı. Lütfen yeniden deneyin.')
    error.status = response.status
    throw error
  }
  return data
}

export function PoppyMark({ className = '' }) {
  return <svg viewBox="0 0 48 54" className={className} fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 14c-8.4-.3-15.2 5.8-15.2 13 0 7.5 6.8 11.7 15.2 13.4 8.4-1.7 15.2-5.9 15.2-13.4 0-7.2-6.8-13.3-15.2-13Z"/>
    <path d="M24 14.7c-5.8 2.7-9.2 7.5-9.2 12.4 0 5.7 4 10 9.2 13.2 5.2-3.2 9.2-7.5 9.2-13.2 0-4.9-3.4-9.7-9.2-12.4Z"/>
    <path d="M24 14.7c-2.2 4-3.5 8-3.5 12.6 0 5 1.4 9.4 3.5 13 2.1-3.6 3.5-8 3.5-13 0-4.6-1.3-8.6-3.5-12.6Z"/>
    <path d="m15.8 15.6-4.1-5.4 7.6 1.7L24 4.5l4.7 7.4 7.6-1.7-4.1 5.4m-11 24.2-1.1 4.6h7.8l-1.1-4.6m-4.5 4.6v6.1m3.4-6.1v6.1"/>
  </svg>
}

export function MillMark() {
  return <svg width="25" height="25" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <ellipse cx="13.5" cy="12" rx="9.7" ry="4.3"/>
    <path d="M3.8 12v5.4c0 2.4 4.3 4.4 9.7 4.4s9.7-2 9.7-4.4V12M3.8 15c0 2.4 4.3 4.3 9.7 4.3s9.7-1.9 9.7-4.3"/>
    <path d="M10.7 11.5c0-.8 1.3-1.4 2.8-1.4s2.8.6 2.8 1.4-1.3 1.4-2.8 1.4-2.8-.6-2.8-1.4ZM21.1 10l3.1-4.1"/>
  </svg>
}

export function Brand({ footer = false }) {
  return <a className={`brand${footer ? ' brand-footer' : ''}`} href={section('')} aria-label="Tahtalı Haşhaşcılık ana sayfa">
    <PoppyMark className="brand-mark" />
    <span className="brand-type">
      <span className="brand-name">Tahtalı</span>
      <span className="brand-caption">HAŞHAŞCILIK</span>
    </span>
  </a>
}

export function Dialog({ title, children, onClose, variant = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    dialog.querySelector('[data-focus]')?.focus()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className={`dialog ${variant}`} aria-label={title}
    onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="dialog-inner">
      <div className="dialog-head">
        <h2>{title}</h2>
        <button className="icon-button" type="button" aria-label="Kapat" onClick={onClose}><X size={22} /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function Quantity({ value, onChange, maximum, label, removable = false }) {
  return <div className="quantity">
    <button type="button" aria-label={`${label} ${removable && value === 1 ? 'sepetten çıkar' : 'adedi azalt'}`}
      onClick={() => onChange(value - 1)} disabled={!removable && value <= 1}><Minus size={14} /></button>
    <output aria-label={`${label} adedi`}>{value}</output>
    <button type="button" aria-label={`${label} adedi artır`} onClick={() => onChange(value + 1)} disabled={value >= maximum}><Plus size={14} /></button>
  </div>
}

export function ProductImage({ product, ...props }) {
  return <img src={product.image} alt={`${product.name}, ${product.weight} g`}
    onError={e => {
      if (e.currentTarget.getAttribute('src') !== '/assets/ezme-detay.webp') e.currentTarget.src = '/assets/ezme-detay.webp'
    }} {...props} />
}

export function Field({ label, hint, children, wide = false }) {
  const id = useId()
  return <div className={`field${wide ? ' field-wide' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </div>
}

export function Feedback({ children, type = 'error' }) {
  return children ? <p className={`feedback feedback-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</p> : null
}
