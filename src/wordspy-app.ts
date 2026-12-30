import { defineAppManifest } from '@wordspy/accounts/apps'

/**
 * How Scorekeeper appears to the other WordSpy apps: served at /wordspy-app.json, and read by
 * the accounts service to dress its sign-in pages in Scorekeeper's look and list it in the
 * games' menus. Change it here and deploy; nothing else needs a release. Format and checks:
 * @wordspy/accounts/apps (see its README).
 *
 * The colours are the :root variables in src/app/globals.css (light and dark);
 * src/wordspy-app.test.ts fails if the two drift apart.
 */
export const wordspyApp = defineAppManifest({
  version: 1,
  id: 'scorekeeper',
  name: 'Scorekeeper',
  tagline: 'Keep score for your card games.',
  kind: 'tool',
  icon: '/icon.svg',
  theme: {
    light: {
      bg: '#f6f4ef',
      bgInk: '#1d1f1e',
      surface: '#ffffff',
      ink: '#1d1f1e',
      muted: '#6b6f6c',
      border: '#dedad0',
      accent: '#1f6f5c',
      accentInk: '#ffffff',
      accentBorder: '#1f6f5c',
      link: '#1f6f5c',
    },
    dark: {
      bg: '#141716',
      bgInk: '#ecefed',
      surface: '#1e2221',
      ink: '#ecefed',
      muted: '#9aa29e',
      border: '#333a37',
      accent: '#3fb28f',
      accentInk: '#0b1512',
      accentBorder: '#3fb28f',
      link: '#3fb28f',
    },
    radius: '12px',
    borderWidth: '1px',
    shadow: 'none',
    bodyFont: 'system',
    headingFont: 'system',
  },
})
