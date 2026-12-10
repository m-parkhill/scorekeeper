'use client'

import { useEffect } from 'react'
import { GAME_TYPE_IDS } from '../core/types'

/** Every page the app can show; the service worker caches all of them on install. */
export const OFFLINE_ROUTES = ['/', '/game', ...GAME_TYPE_IDS.map((id) => `/new/${id}`)]

/**
 * Registers the offline service worker (production only; it would fight with
 * dev-server hot reloading). The build version and route list go in the
 * script URL, so a new deploy or a new game installs a fresh worker.
 *
 * A new version activates the next time the app is fully closed and reopened,
 * so an open game is never swapped out mid-hand.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    if (process.env.NODE_ENV !== 'production') {
      // A worker left over from running a production build on this origin
      // would serve stale cached code to the dev server; remove it.
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()))
      return
    }
    const params = new URLSearchParams({
      v: process.env.NEXT_PUBLIC_APP_VERSION ?? 'unknown',
      routes: JSON.stringify(OFFLINE_ROUTES),
    })
    navigator.serviceWorker.register(`/sw.js?${params}`, { scope: '/' }).catch((err) => {
      console.warn('Service worker registration failed', err)
    })
  }, [])
  return null
}
