import { createServer } from 'node:http'
import { httpServerHandler } from 'cloudflare:node'
import { DurableObject } from 'cloudflare:workers'
import { createApp } from './app.js'
import { createStore } from './store-core.js'
import { createMediaStore } from './worker-media.js'

const shopPath = /^(?:\/$|\/robots\.txt$|\/(?:api|media|admin|siparis|urun)(?:\/|$))/

function sqliteAdapter(sql) {
  return {
    exec: statement => sql.exec(statement),
    prepare(statement) {
      return {
        get: (...params) => sql.exec(statement, ...params).next().value,
        all: (...params) => sql.exec(statement, ...params).toArray(),
        run: (...params) => ({ changes: sql.exec(statement, ...params).rowsWritten }),
      }
    },
  }
}

export class Shop extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    const { storage } = ctx
    const store = createStore(sqliteAdapter(storage.sql), operation => storage.transactionSync(operation))
    this.media = createMediaStore(storage)
    const publicOrigin = new URL(env.PUBLIC_ORIGIN || 'https://tahtali.meta-bsn.workers.dev').origin
    const app = createApp(store, {
      publicOrigin,
      setupKey: () => {
        const key = env.ADMIN_SETUP_KEY?.trim()
        return key?.length >= 32 ? key : undefined
      },
      clientAddress: req => req.get('cf-connecting-ip') || req.ip || 'shop',
      saveMedia: this.media.save,
      async readTemplate() {
        const response = await env.ASSETS.fetch(new URL('/index.html', publicOrigin))
        if (!response.ok) throw new Error('Mağaza şablonu yüklenemedi.')
        return response.text()
      },
    })
    this.http = httpServerHandler(createServer(app))
  }

  handle(request) {
    if (new URL(request.url).pathname.startsWith('/media/')) return this.media.fetch(request)
    return this.http.fetch(request)
  }
}

export default {
  fetch(request, env) {
    return shopPath.test(new URL(request.url).pathname)
      ? env.SHOP.getByName('tahtali').handle(request)
      : env.ASSETS.fetch(request)
  },
}
