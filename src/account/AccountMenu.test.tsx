// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The kit's offline cache (see @wordspy/accounts README).
const CACHE_KEY = 'wordspy-accounts:me:v1'
const DAY = 24 * 60 * 60 * 1000

const user = {
  id: 'c56801f5-425b-4682-a1ef-c6718f9f1e9d',
  displayName: 'Robin',
  avatarBgColor: '#6366f1',
  avatarTextColor: '#ffffff',
  roles: ['user'],
}

function signedIn(expiresAt = new Date(Date.now() + 30 * DAY).toISOString()) {
  return { signedIn: true, user, sessionExpiresAt: expiresAt }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** In-memory Storage. (Node 25's own global localStorage can shadow jsdom's.) */
function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    key: (i) => Array.from(data.keys())[i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  }
}

let container: HTMLDivElement
let root: Root | null = null
let fetchMock: ReturnType<typeof vi.fn>

/** Fresh module state per test: the kit keeps the account in module scope. */
async function renderMenu() {
  const { default: AccountMenu } = await import('./AccountMenu')
  root = createRoot(container)
  await act(async () => {
    root!.render(<AccountMenu />)
  })
  // Let the /api/me check (started in an effect) settle.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return container.querySelector<HTMLAnchorElement>('a.account-button')
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.resetModules()
  vi.stubGlobal('localStorage', memoryStorage())
  container = document.createElement('div')
  document.body.appendChild(container)
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('AccountMenu', () => {
  it('calls /api/me on the production accounts origin with credentials', async () => {
    fetchMock.mockResolvedValue(json({ signedIn: false }))
    await renderMenu()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://accounts.wordspy.ca/api/me')
    expect(init).toMatchObject({ credentials: 'include', cache: 'no-store' })
  })

  it('uses NEXT_PUBLIC_ACCOUNTS_URL when set (local dev)', async () => {
    vi.stubEnv('NEXT_PUBLIC_ACCOUNTS_URL', 'http://localhost:3104')
    fetchMock.mockResolvedValue(json({ signedIn: false }))
    const link = await renderMenu()
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3104/api/me')
    expect(link?.href).toMatch(/^http:\/\/localhost:3104\/sign-in\?returnTo=/)
  })

  it('signed out: shows a sign-in link that returns to this page', async () => {
    fetchMock.mockResolvedValue(json({ signedIn: false }))
    const link = await renderMenu()
    expect(link?.textContent).toBe('Sign in')
    expect(link?.dataset.wordspyAccount).toBe('signed-out')
    expect(link?.href).toBe(`https://accounts.wordspy.ca/sign-in?returnTo=${encodeURIComponent(location.href)}`)
  })

  it('signed out: clears a stale cached profile', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(signedIn()))
    fetchMock.mockResolvedValue(json({ signedIn: false }))
    const link = await renderMenu()
    expect(link?.dataset.wordspyAccount).toBe('signed-out')
    expect(localStorage.getItem(CACHE_KEY)).toBeNull()
  })

  it('signed in: shows the name, links to the account page (returning here), and caches the profile', async () => {
    fetchMock.mockResolvedValue(json(signedIn()))
    const link = await renderMenu()
    expect(link?.dataset.wordspyAccount).toBe('signed-in')
    expect(link?.textContent).toContain('Robin')
    expect(link?.textContent).not.toContain('offline')
    // returnTo gives the account page a "Back to" link, and signing out there comes back here.
    expect(link?.href).toBe(`https://accounts.wordspy.ca/account?returnTo=${encodeURIComponent(location.href)}`)
    expect(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')).toMatchObject({ signedIn: true, user })
  })

  it('offline with a cached profile: shows it with the offline badge', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(signedIn()))
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const link = await renderMenu()
    expect(link?.dataset.wordspyAccount).toBe('offline')
    expect(link?.textContent).toContain('Robin')
    expect(link?.textContent).toContain('offline')
    expect(link?.href).toBe(`https://accounts.wordspy.ca/account?returnTo=${encodeURIComponent(location.href)}`)
    // The cache is kept for next time.
    expect(localStorage.getItem(CACHE_KEY)).not.toBeNull()
  })

  it('offline per navigator.onLine: uses the cache without trying the network', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(signedIn()))
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const link = await renderMenu()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(link?.dataset.wordspyAccount).toBe('offline')
  })

  it('accounts service down (503): treated like offline', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(signedIn()))
    fetchMock.mockResolvedValue(json({ error: 'unavailable' }, 503))
    const link = await renderMenu()
    expect(link?.dataset.wordspyAccount).toBe('offline')
  })

  it('offline with an expired cache: counts as signed out and renders nothing', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(signedIn(new Date(Date.now() - 1000).toISOString())))
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const link = await renderMenu()
    expect(link).toBeNull()
    expect(container.textContent).toBe('')
  })

  it('offline with no cache: renders nothing (sign-in needs the network)', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await renderMenu()
    expect(container.textContent).toBe('')
  })

  it('online with an expired cache: shows sign in', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(signedIn(new Date(Date.now() - 1000).toISOString())))
    fetchMock.mockResolvedValue(json({ signedIn: false }))
    const link = await renderMenu()
    expect(link?.dataset.wordspyAccount).toBe('signed-out')
  })
})
