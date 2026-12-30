import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseAppManifest } from '@wordspy/accounts/apps'
import { wordspyApp } from './wordspy-app'
import { GET } from './app/wordspy-app.json/route'

const css = readFileSync(path.join(__dirname, 'app', 'globals.css'), 'utf8')

/** The custom properties in the first `:root { … }` block of `source`. */
function rootVars(source: string): Record<string, string> {
  const block = /:root\s*\{([^}]*)\}/.exec(source)?.[1] ?? ''
  const vars: Record<string, string> = {}
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[match[1]] = match[2].trim()
  return vars
}

const light = rootVars(css)
const dark = rootVars(css.slice(css.indexOf('@media (prefers-color-scheme: dark)')))

describe('WordSpy app manifest', () => {
  it('passes the accounts service checks with no warnings', () => {
    expect(parseAppManifest(wordspyApp, 'https://score.wordspy.ca')).toMatchObject({ ok: true, warnings: [] })
  })

  it.each([
    ['light', light],
    ['dark', dark],
  ] as const)('uses the %s colours from globals.css', (scheme, vars) => {
    const colors = wordspyApp.theme![scheme]!
    expect(colors.bg).toBe(vars['--bg'])
    expect(colors.bgInk).toBe(vars['--text'])
    expect(colors.surface).toBe(vars['--surface'])
    expect(colors.ink).toBe(vars['--text'])
    expect(colors.muted).toBe(vars['--muted'])
    expect(colors.border).toBe(vars['--border'])
    expect(colors.accent).toBe(vars['--accent'])
    expect(colors.accentInk).toBe(vars['--accent-text'])
  })

  it('points at an icon that exists and is small enough', () => {
    const file = path.join(__dirname, '..', 'public', wordspyApp.icon)
    expect(statSync(file).size).toBeLessThan(48 * 1024)
  })

  it('is served at /wordspy-app.json', async () => {
    const res = GET()
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(await res.json()).toEqual(wordspyApp)
  })
})
