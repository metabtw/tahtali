const chunkSize = 1024 * 1024
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4' }

function byteRange(range, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range)
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  return start <= end ? { start, end } : null
}

export function createMediaStore(storage) {
  const { sql } = storage
  sql.exec(`
    CREATE TABLE IF NOT EXISTS media (
      name TEXT PRIMARY KEY,
      size INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_chunks (
      name TEXT NOT NULL REFERENCES media(name) ON DELETE CASCADE,
      part INTEGER NOT NULL,
      data BLOB NOT NULL,
      PRIMARY KEY (name, part)
    );
  `)
  return {
    save(name, buffer) {
      storage.transactionSync(() => {
        sql.exec('INSERT INTO media (name, size) VALUES (?, ?)', name, buffer.length)
        for (let start = 0, part = 0; start < buffer.length; start += chunkSize, part++) {
          const chunk = buffer.subarray(start, start + chunkSize)
          const bytes = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength)
          sql.exec('INSERT INTO media_chunks (name, part, data) VALUES (?, ?, ?)', name, part, bytes)
        }
      })
    },
    fetch(request) {
      if (!['GET', 'HEAD'].includes(request.method)) {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
      }
      const filename = /^\/media\/([a-f0-9]{32}\.(jpg|png|webp|mp4))$/.exec(new URL(request.url).pathname)
      if (!filename) return new Response(null, { status: 404 })
      const [, name, extension] = filename
      const file = sql.exec('SELECT size FROM media WHERE name = ?', name).next().value
      if (!file) return new Response(null, { status: 404 })
      const range = request.headers.get('range')
      const bounds = range ? byteRange(range, file.size) : { start: 0, end: file.size - 1 }
      if (!bounds) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${file.size}` } })
      }

      const { start, end } = bounds
      const headers = {
        'Content-Type': contentTypes[extension],
        'Content-Length': end - start + 1,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=604800, immutable',
        'X-Content-Type-Options': 'nosniff',
      }
      if (range) headers['Content-Range'] = `bytes ${start}-${end}/${file.size}`
      let offset = start
      const body = request.method === 'HEAD' ? null : new ReadableStream({
        pull(controller) {
          const part = Math.floor(offset / chunkSize)
          const chunk = sql.exec('SELECT data FROM media_chunks WHERE name = ? AND part = ?', name, part).one()
          const from = offset % chunkSize
          const to = Math.min(chunk.data.byteLength, from + end - offset + 1)
          controller.enqueue(new Uint8Array(chunk.data, from, to - from))
          offset += to - from
          if (offset > end) controller.close()
        },
      })
      return new Response(body, { headers, status: range ? 206 : 200 })
    },
  }
}
