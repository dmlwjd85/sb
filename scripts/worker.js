// CACHE and FILES are supplied by build-sw.mjs. Only handle this exhibition's files.
const paths = new Set(FILES.map(file => new URL(file, self.registration.scope).pathname))
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll(FILES.map(file => new Request(new URL(file, self.registration.scope), {cache: 'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('sb-exhibit-') && key !== CACHE) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

async function load(request, path) {
  // Pick up newly published pages on the next connected visit.
  if (request.mode === 'navigate' || path.endsWith('.webmanifest')) {
    try {
      const response = await fetch(request)
      if (response.ok) return response
    } catch { /* Fall back to the copy saved during installation. */ }
  }
  const cache = await caches.open(CACHE)
  const response = await cache.match(path)
  if (!response) return fetch(request)
  // Mobile audio players ask for byte ranges even on the first play.
  const range = request.headers.get('Range')
  if (!range) return response
  const match = /^bytes=(\d+)-(\d*)$/.exec(range)
  if (!match) return fetch(request)
  const data = await response.blob()
  const start = Number(match[1])
  const end = match[2] ? Math.min(Number(match[2]) + 1, data.size) : data.size
  if (start >= end) return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + data.size}})
  return new Response(data.slice(start, end, data.type), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Range': 'bytes ' + start + '-' + (end - 1) + '/' + data.size,
      'Content-Length': String(end - start),
      'Content-Type': data.type
    }
  })
}

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const path = url.pathname.replace(/\/$/, '/index.html')
  if (paths.has(path)) event.respondWith(load(request, path))
})
