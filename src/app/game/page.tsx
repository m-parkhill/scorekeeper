import { Suspense } from 'react'
import { GameRoute } from './GameRoute'

// The game id is a query parameter (/game?id=…) rather than a path segment, so
// this page is a single static file. Game ids are created on the device, so
// they can't be pre-rendered, and one static page lets the service worker
// serve any game offline.
export default function Page() {
  return (
    <Suspense>
      <GameRoute />
    </Suspense>
  )
}
