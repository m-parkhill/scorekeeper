'use client'

import { useSearchParams } from 'next/navigation'
import { GameScreen } from '../../screens/GameScreen'

export function GameRoute() {
  const id = useSearchParams().get('id') ?? ''
  return <GameScreen key={id} id={id} />
}
