'use client'

import { notFound } from 'next/navigation'
import { getGame } from '../../../games/registry'
import { NewGame } from '../../../screens/NewGame'

export function NewGameRoute({ gameType }: { gameType: string }) {
  const def = getGame(gameType)
  if (!def) notFound()
  return <NewGame key={def.id} def={def} />
}
