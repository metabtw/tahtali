import express from 'express'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createApp } from './app.js'
import * as store from './store.js'

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT || 3000)
const publicOrigin = process.env.PUBLIC_ORIGIN ? new URL(process.env.PUBLIC_ORIGIN).origin : ''
const root = resolve('.')
const vite = dev ? await (await import('vite')).createServer({ server: { middlewareMode: true }, appType: 'custom' }) : null

const app = createApp(store, {
  dev,
  publicOrigin,
  setupKey: store.setupKey,
  saveMedia: (filename, buffer) => writeFile(resolve(store.mediaDir, filename), buffer, { flag: 'wx' }),
  readTemplate: () => readFile(resolve(root, dev ? 'index.html' : 'dist/index.html'), 'utf8'),
  transformHtml: vite ? (req, html) => vite.transformIndexHtml(req.originalUrl, html) : undefined,
  mountStatic(app) {
    app.use('/media', express.static(store.mediaDir, { maxAge: '7d', immutable: true, index: false, fallthrough: false }))
    if (vite) app.use(vite.middlewares)
    else app.use(express.static(resolve(root, 'dist'), { index: false, maxAge: '1h' }))
  },
})

app.listen(port, '0.0.0.0', () => console.log(`Tahtalı Haşhaşcılık 0.0.0.0:${port} üzerinde hazır.`))
