import type { Player } from '../../core/types'
import type { PlayerToken } from '../types'

/**
 * Dutch Blitz decks are told apart by the picture on the back of the cards.
 * Per dutchblitz.com:
 *  - Original (green box): green pump, red carriage, blue plow, yellow bucket.
 *  - Purple Expansion Pack (for 5–8 players with the green or blue box):
 *    orange hat, navy wheelbarrow, pink water can, purple butter churn.
 * The Blue Expansion Pack reuses the original four pictures with the colours
 * switched; the site doesn't say which colour goes with which, so it isn't here.
 */
export type DeckSymbol = 'pump' | 'carriage' | 'plow' | 'bucket' | 'hat' | 'wheelbarrow' | 'waterCan' | 'butterChurn'

export interface Deck {
  /** Stored on the player as their token; keep stable. */
  id: DeckSymbol
  label: string
  color: string
  pack: 'original' | 'purple'
}

export const DECKS: Deck[] = [
  { id: 'pump', label: 'Pump', color: '#3c9d5d', pack: 'original' },
  { id: 'carriage', label: 'Carriage', color: '#d1495b', pack: 'original' },
  { id: 'plow', label: 'Plow', color: '#2e86ab', pack: 'original' },
  { id: 'bucket', label: 'Bucket', color: '#e9b308', pack: 'original' },
  { id: 'hat', label: 'Hat', color: '#e8772e', pack: 'purple' },
  { id: 'wheelbarrow', label: 'Wheelbarrow', color: '#2b3a67', pack: 'purple' },
  { id: 'waterCan', label: 'Water can', color: '#e06c9f', pack: 'purple' },
  { id: 'butterChurn', label: 'Butter churn', color: '#8f5bbf', pack: 'purple' },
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
  // Brimmed hat: crown, band, brim.
  hat: (
    <>
      <path d="M7 16V9c0-3 10-3 10 0v7" />
      <path d="M7 13h10" />
      <path d="M2 16c3 3 17 3 20 0" />
    </>
  ),
  // Wheelbarrow: tray, wheel, leg, handle.
  wheelbarrow: (
    <>
      <path d="M2 8h13l-3 6H5z" />
      <circle cx="17" cy="17" r="2.5" />
      <path d="M12 14l3.5 2" />
      <path d="M6 14v5" />
      <path d="M2 8l-1-2" />
    </>
  ),
  // Watering can: body, handle, spout, rose.
  waterCan: (
    <>
      <path d="M4 10h10v9H4z" />
      <path d="M6 10c0-4 6-4 6 0" />
      <path d="M14 14l5-5" />
      <path d="M18 7l3 3" />
    </>
  ),
  // Butter churn: tapered barrel, hoops, dasher.
  butterChurn: (
    <>
      <path d="M7 8h10l-1.5 13h-7z" />
      <path d="M7.5 12h9" />
      <path d="M8.3 17h7.4" />
      <path d="M12 8V2" />
      <path d="M10 3h4" />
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
        {PATHS[d.id]}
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
