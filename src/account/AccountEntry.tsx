'use client'

import dynamic from 'next/dynamic'
import { Component, type ReactNode } from 'react'

function NoAccount() {
  return null
}

// Client-only and code-split: pages stay statically pre-rendered and the
// account code stays out of the main bundle. If the chunk can't load (e.g.
// offline before it was ever cached), show nothing rather than failing.
const AccountMenu = dynamic(() => import('./AccountMenu').catch(() => NoAccount), {
  ssr: false,
  loading: NoAccount,
})

/** Keeps any error in the optional account UI from taking down the screen. */
class AccountErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn('Account UI failed', error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Optional sign-in entry point. The app never requires an account. */
export function AccountEntry() {
  return (
    <AccountErrorBoundary>
      <AccountMenu />
    </AccountErrorBoundary>
  )
}
