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
 *  - /_next/static/*: content-hashed and immutable, so cache first. Install
 *    precaches those each page references, plus lazy chunks they name.
 *  - Everything else same-origin: cached copy immediately, refreshed in the background.
 *  - Other origins, including the accounts service (accounts.wordspy.ca, or
 *    NEXT_PUBLIC_ACCOUNTS_URL locally): never intercepted or cached, so
 *    /api/me and sign-in always hit the network. The signed-in profile shown
 *    offline comes from the accounts kit's localStorage cache, not from here.
 *    Covered by src/account/sw.test.ts.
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
  await precacheLazyChunks(cache, assets)
}

/**
 * Code-split chunks loaded on demand (e.g. the account menu, src/account/) are
 * named only inside other chunks, as "static/chunks/<hash>.js". Follow those
 * so they work offline too. Best-effort: a miss here never fails the install.
 */
async function precacheLazyChunks(cache, assets) {
  const seen = new Set(assets)
  let scan = [...assets].filter((a) => a.endsWith('.js'))
  for (let depth = 0; depth < 3 && scan.length > 0; depth++) {
    const found = []
    for (const asset of scan) {
      const res = await cache.match(asset)
      if (!res) continue
      const js = await res.text()
      for (const m of js.matchAll(/["']static\/chunks\/[\w.-]+\.(?:js|css)["']/g)) {
        const url = `/_next/${m[0].slice(1, -1)}`
        if (seen.has(url)) continue
        seen.add(url)
        found.push(url)
      }
    }
    await Promise.all(found.map((url) => cache.add(url).catch(() => {})))
    scan = found.filter((url) => url.endsWith('.js'))
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  // Same-origin GETs only. Returning without respondWith() leaves the request
  // to the browser, untouched; this is what keeps the accounts service live.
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
