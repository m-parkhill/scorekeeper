/*
 * Offline support. All game data lives on the device, so the only thing that
 * needs the network is the app itself (HTML, JS, CSS). This worker keeps a
 * copy of every page and asset so the app opens with no connection.
 *
 * Registered as /sw.js?v=<build>&routes=<json> (see ServiceWorker.tsx). A new
 * deploy changes `v`, which installs a fresh worker with its own cache.
 *
 *  - Pages: network first (with a short timeout for bad signal), falling back
 *    to the cached copy. Query strings are ignored, so /game?id=… uses the
 *    cached /game page.
 *  - /_next/static/*: content-hashed and immutable, so cache first.
 *  - Everything else same-origin: cached copy immediately, refreshed in the background.
 */

const params = new URL(self.location.href).searchParams
const VERSION = params.get('v') || 'dev'
const ROUTES = JSON.parse(params.get('routes') || '["/"]')
const CACHE = `scorekeeper-${VERSION}`
const NETWORK_TIMEOUT_MS = 3000
const EXTRA_FILES = ['/manifest.webmanifest', '/icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(precache())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('scorekeeper-') && k !== CACHE).map((k) => caches.delete(k))),
    ),
  )
})

/** Cache every page plus the scripts and styles each one references. */
async function precache() {
  const cache = await caches.open(CACHE)
  const assets = new Set(EXTRA_FILES)
  await Promise.all(
    ROUTES.map(async (route) => {
      const res = await fetch(route, { cache: 'reload' })
      if (!res.ok) throw new Error(`Precache failed for ${route}: ${res.status}`)
      const html = await res.clone().text()
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s\\)]+/g)) assets.add(m[0])
      await cache.put(route, res)
    }),
  )
  await cache.addAll([...assets])
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(page(req, url))
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(req))
  } else if (!url.searchParams.has('_rsc') && !req.headers.has('RSC')) {
    // RSC payloads (client-side navigation data) go straight to the network;
    // if that fails, Next falls back to a full page load, which page() serves.
    event.respondWith(staleWhileRevalidate(req))
  }
})

async function page(req, url) {
  const cache = await caches.open(CACHE)
  const key = url.pathname
  try {
    const res = await withTimeout(fetch(req), NETWORK_TIMEOUT_MS)
    if (res.ok) cache.put(key, res.clone())
    return res
  } catch {
    const cached = (await cache.match(key)) || (await cache.match('/'))
    return cached || Response.error()
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(req)
  if (cached) return cached
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(req, { ignoreSearch: true })
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone())
      return res
    })
    .catch(() => cached || Response.error())
  return cached || network
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}
