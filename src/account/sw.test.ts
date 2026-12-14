import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

type Files = Record<string, string>

/**
 * Loads public/sw.js in a sandbox with a fake worker global: a Map-backed
 * Cache and a fetch that serves `files` by path (404 otherwise).
 */
function loadWorker(appOrigin = 'https://score.wordspy.ca', files: Files = {}) {
  const handlers: Record<string, (event: unknown) => void> = {}
  const pathOf = (input: string | { url: string }) =>
    typeof input === 'string' ? input : new URL(input.url).pathname
  const fetchSpy = vi.fn((input: string | { url: string }) => {
    const body = files[pathOf(input)]
    return Promise.resolve(body === undefined ? new Response('', { status: 404 }) : new Response(body))
  })
  const stored = new Map<string, Response>()
  async function add(url: string) {
    const res = await fetchSpy(url)
    if (!res.ok) throw new TypeError(`${url}: ${res.status}`)
    stored.set(url, res)
  }
  const cache = {
    match: vi.fn((key: string | { url: string }) => Promise.resolve(stored.get(pathOf(key))?.clone())),
    put: vi.fn((key: string | { url: string }, res: Response) => void stored.set(pathOf(key), res)),
    add: vi.fn(add),
    addAll: vi.fn((urls: string[]) => Promise.all(urls.map(add))),
  }
  const caches = {
    open: vi.fn(() => Promise.resolve(cache)),
    keys: vi.fn(() => Promise.resolve(['scorekeeper-old', 'scorekeeper-test', 'something-else'])),
    delete: vi.fn(() => Promise.resolve(true)),
  }
  const self = {
    location: { href: `${appOrigin}/sw.js?v=test&routes=%5B%22%2F%22%5D`, origin: appOrigin },
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      handlers[type] = handler
    },
  }
  runInNewContext(readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8'), {
    self,
    URL,
    Response,
    Set,
    Promise,
    JSON,
    setTimeout,
    clearTimeout,
    fetch: fetchSpy,
    caches,
  })

  /** Dispatches a fetch event; true if the worker called respondWith (took it over). */
  function intercepts(url: string, init: { method?: string; mode?: string; headers?: Record<string, string> } = {}) {
    const respondWith = vi.fn()
    handlers.fetch({
      request: { url, method: init.method ?? 'GET', mode: init.mode ?? 'cors', headers: new Headers(init.headers) },
      respondWith,
    })
    return respondWith.mock.calls.length > 0
  }

  /** Runs the install event (precache) to completion. */
  async function install() {
    let done: Promise<unknown> = Promise.resolve()
    handlers.install({ waitUntil: (p: Promise<unknown>) => (done = p) })
    await done
    return [...stored.keys()].sort()
  }
  return { intercepts, install, handlers, fetchSpy, cache, caches }
}

describe('service worker and the accounts service', () => {
  it('never intercepts the production accounts origin', () => {
    const sw = loadWorker()
    expect(sw.intercepts('https://accounts.wordspy.ca/api/me')).toBe(false)
    expect(sw.intercepts('https://accounts.wordspy.ca/api/auth/token')).toBe(false)
    expect(sw.intercepts('https://accounts.wordspy.ca/sign-in?returnTo=https%3A%2F%2Fscore.wordspy.ca%2F', { mode: 'navigate' })).toBe(false)
    expect(sw.intercepts('https://accounts.wordspy.ca/api/me', { method: 'OPTIONS' })).toBe(false)
    // Not intercepted means nothing was fetched or cached on its behalf.
    expect(sw.fetchSpy).not.toHaveBeenCalled()
    expect(sw.cache.put).not.toHaveBeenCalled()
  })

  it('never intercepts a local accounts service on another port', () => {
    const sw = loadWorker('http://localhost:3000')
    expect(sw.intercepts('http://localhost:3104/api/me')).toBe(false)
    expect(sw.intercepts('http://localhost:3104/sign-in?returnTo=x', { mode: 'navigate' })).toBe(false)
  })

  it('still handles the app’s own pages and assets (sanity check of the harness)', () => {
    const sw = loadWorker()
    expect(sw.intercepts('https://score.wordspy.ca/', { mode: 'navigate' })).toBe(true)
    expect(sw.intercepts('https://score.wordspy.ca/_next/static/chunks/app.js')).toBe(true)
    expect(sw.intercepts('https://score.wordspy.ca/icon.svg')).toBe(true)
  })

  it('keeps one cache per build version and drops older ones on activate', async () => {
    const sw = loadWorker()
    sw.intercepts('https://score.wordspy.ca/', { mode: 'navigate' })
    expect(sw.caches.open).toHaveBeenCalledWith('scorekeeper-test')

    let done: Promise<unknown> = Promise.resolve()
    sw.handlers.activate({ waitUntil: (p: Promise<unknown>) => (done = p) })
    await done
    expect(sw.caches.delete.mock.calls).toEqual([['scorekeeper-old']])
  })

  it('precaches lazy chunks named inside other chunks (e.g. the account menu)', async () => {
    const sw = loadWorker('https://score.wordspy.ca', {
      '/': '<script src="/_next/static/chunks/main.js"></script>',
      '/manifest.webmanifest': '{}',
      '/icon.svg': '<svg/>',
      '/_next/static/chunks/main.js': 'e.l("static/chunks/account.js");e.l("static/chunks/missing.js")',
      '/_next/static/chunks/account.js': 'x("static/chunks/deeper.js")',
      '/_next/static/chunks/deeper.js': '',
    })
    // missing.js 404s: skipped, and install still succeeds.
    expect(await sw.install()).toEqual([
      '/',
      '/_next/static/chunks/account.js',
      '/_next/static/chunks/deeper.js',
      '/_next/static/chunks/main.js',
      '/icon.svg',
      '/manifest.webmanifest',
    ])
    expect(sw.fetchSpy.mock.calls.some(([u]) => String(u).includes('accounts.wordspy.ca'))).toBe(false)
  })
})
