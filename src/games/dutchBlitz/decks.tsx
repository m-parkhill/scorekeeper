import type { Player } from '../../core/types'
import type { PlayerToken } from '../types'

/**
 * Dutch Blitz decks are told apart by the picture on the back of the cards.
 * The base game has four (pump, carriage, plow, bucket); the expansion pack adds
 * four more decks for up to 8 players, which we show with the same pictures in
 * different colours.
 */
export type DeckSymbol = 'pump' | 'carriage' | 'plow' | 'bucket'

export interface Deck {
  id: string
  symbol: DeckSymbol
  label: string
  color: string
}

const SYMBOL_LABEL: Record<DeckSymbol, string> = { pump: 'Pump', carriage: 'Carriage', plow: 'Plow', bucket: 'Bucket' }

function deck(symbol: DeckSymbol, color: string, expansion = false): Deck {
  return {
    id: expansion ? `${symbol}-x` : symbol,
    symbol,
    label: expansion ? `${SYMBOL_LABEL[symbol]} (expansion)` : SYMBOL_LABEL[symbol],
    color,
  }
}

export const DECKS: Deck[] = [
  deck('pump', '#3c9d5d'),
  deck('carriage', '#d1495b'),
  deck('plow', '#2e86ab'),
  deck('bucket', '#e9b308'),
  deck('pump', '#8f5bbf', true),
  deck('carriage', '#4b8b8b', true),
  deck('plow', '#e06c9f', true),
  deck('bucket', '#a0522d', true),
]

export function getDeck(id: string | undefined): Deck | undefined {
  return DECKS.find((d) => d.id === id)
}

const PATHS: Record<DeckSymbol, React.ReactNode> = {
  // Hand water pump: body, spout, handle, base.
  pump: (
    <>
      <rect x="9" y="6" width="6" height="13" rx="1" />
      <path d="M9 9H5v3" />
      <path d="M15 8l5-4" />
      <circle cx="12" cy="4.5" r="1.5" />
      <path d="M6 21h12" />
    </>
  ),
  // Carriage (buggy): body, folding top, wheels, shaft.
  carriage: (
    <>
      <path d="M4 10h14l-1 5H5z" />
      <path d="M5 10V5h6c2.5 0 4 2 4 5" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="15" cy="18" r="2" />
      <path d="M18 11l4-2" />
    </>
  ),
  // Walking plow: handles, beam, share.
  plow: (
    <>
      <path d="M20 4l-9 9" />
      <path d="M16 3l-6 7" />
      <path d="M11 13H4" />
      <path d="M8 13l-2 5h6l-1-5" />
    </>
  ),
  // Pail with bail handle.
  bucket: (
    <>
      <path d="M5 9h14l-2 11H7z" />
      <path d="M5 9c0-5 14-5 14 0" />
      <path d="M6 13h12" />
    </>
  ),
}

/** Text/icon colour that reads on a deck colour: dark on light ones like the bucket's yellow. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#1d1d1b' : '#fff'
}

/** The deck's picture in a circle of the deck's colour. */
export function DeckIcon({ deckId, size = 32 }: { deckId: string | undefined; size?: number }) {
  const d = getDeck(deckId)
  if (!d) return <span className="dot" />
  return (
    <span
      className="deck-icon"
      style={{ '--player': d.color, color: inkOn(d.color), width: size, height: size } as React.CSSProperties}
      title={d.label}
    >
      <svg
        viewBox="0 0 24 24"
        width={size * 0.62}
        height={size * 0.62}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {PATHS[d.symbol]}
      </svg>
    </span>
  )
}

/** Small marker for a player: their deck if they have one, else their colour dot. */
export function PlayerMark({ player, size }: { player: Player; size?: number }) {
  return <DeckIcon deckId={player.token} size={size} />
}

export const DECK_TOKENS: PlayerToken[] = DECKS.map((d) => ({
  id: d.id,
  label: d.label,
  color: d.color,
  icon: <DeckIcon deckId={d.id} />,
}))
