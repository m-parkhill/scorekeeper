import { describe, expect, it } from 'vitest'
import { DEFAULT_ACCOUNTS_ORIGIN, resolveAccountsOrigin } from './origin'

describe('resolveAccountsOrigin', () => {
  it('defaults to production', () => {
    expect(DEFAULT_ACCOUNTS_ORIGIN).toBe('https://accounts.wordspy.ca')
    expect(resolveAccountsOrigin(undefined)).toBe(DEFAULT_ACCOUNTS_ORIGIN)
    expect(resolveAccountsOrigin('  ')).toBe(DEFAULT_ACCOUNTS_ORIGIN)
  })

  it('accepts a local dev URL and keeps only the origin', () => {
    expect(resolveAccountsOrigin('http://localhost:3104')).toBe('http://localhost:3104')
    expect(resolveAccountsOrigin('http://localhost:3104/')).toBe('http://localhost:3104')
    expect(resolveAccountsOrigin(' https://accounts.example.test/x?y=1 ')).toBe('https://accounts.example.test')
  })

  it('falls back to production for anything that is not an http(s) URL', () => {
    expect(resolveAccountsOrigin('localhost:3104')).toBe(DEFAULT_ACCOUNTS_ORIGIN)
    expect(resolveAccountsOrigin('javascript:alert(1)')).toBe(DEFAULT_ACCOUNTS_ORIGIN)
    expect(resolveAccountsOrigin('not a url')).toBe(DEFAULT_ACCOUNTS_ORIGIN)
  })
})
