/**
 * Origin of the shared wordspy.ca accounts service.
 *
 * Set NEXT_PUBLIC_ACCOUNTS_URL to point at another instance (local dev:
 * http://localhost:3104). It's inlined at build time. Anything that isn't an
 * http(s) URL falls back to production.
 */
export const DEFAULT_ACCOUNTS_ORIGIN = 'https://accounts.wordspy.ca'

export function resolveAccountsOrigin(value: string | undefined): string {
  if (!value || !value.trim()) return DEFAULT_ACCOUNTS_ORIGIN
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return DEFAULT_ACCOUNTS_ORIGIN
    return url.origin
  } catch {
    return DEFAULT_ACCOUNTS_ORIGIN
  }
}

// Read as a literal `process.env.NEXT_PUBLIC_…` so Next inlines it.
export const ACCOUNTS_ORIGIN = resolveAccountsOrigin(process.env.NEXT_PUBLIC_ACCOUNTS_URL)
