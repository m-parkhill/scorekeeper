'use client'

import { configureAccounts } from '@wordspy/accounts'
import { AccountButton } from '@wordspy/accounts/react'
import { ACCOUNTS_ORIGIN } from './origin'

// Runs when this chunk first loads, before AccountButton checks /api/me.
configureAccounts({ accountsOrigin: ACCOUNTS_ORIGIN })

/**
 * The optional wordspy.ca account: "Sign in" when signed out, avatar and name
 * (linking to the account page) when signed in, with an "offline" badge when
 * showing the cached profile. Renders nothing until the state is known, and
 * nothing when signed out and offline. Loaded lazily by AccountEntry.
 *
 * Both links carry the current page as returnTo (the kit's default), so sign-in
 * comes back here, and the account page shows a "Back to" link and returns
 * here after signing out.
 *
 * Display only: nothing in the app depends on being signed in.
 */
export default function AccountMenu() {
  return <AccountButton className="account-button" />
}
