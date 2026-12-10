import { GAME_TYPE_IDS } from '../../../core/types'
import { NewGameRoute } from './NewGameRoute'

// Every game's setup page is pre-rendered at build time so the service worker
// can cache it for offline use.
export const dynamicParams = false

export function generateStaticParams() {
  return GAME_TYPE_IDS.map((gameType) => ({ gameType }))
}

export default async function Page({ params }: { params: Promise<{ gameType: string }> }) {
  const { gameType } = await params
  return <NewGameRoute gameType={gameType} />
}
