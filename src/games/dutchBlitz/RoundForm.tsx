import { useState } from 'react'
import type { Player } from '../../core/types'
import { ScrollPicker } from '../../ui/ScrollPicker'
import { signed } from '../../ui/format'
import { inkOn, PlayerMark } from './decks'
import { BLITZ_PILE_SIZE, DECK_SIZE, roundPoints, type DutchBlitzRound } from './rules'

interface Props {
  players: Player[]
  roundNumber: number
  initial?: DutchBlitzRound
  /** The round before this one, used to start each center-cards strip near that player's last count. */
  previous?: DutchBlitzRound
  onSave(data: DutchBlitzRound): void
  onCancel(): void
  onDelete?(): void
}

interface Draft {
  center: number | null
  blitzLeft: number | null
}

/** Where the center-cards strip starts for round 1: a typical count. */
const TYPICAL_CENTER = 10

/**
 * Mirrors how a Dutch Blitz round is actually counted at the table:
 * each player counts what's left in their Blitz pile (0–10, tap a chip),
 * then the center cards are sorted by back and counted (swipe the number strip).
 */
export function RoundForm({ players, roundNumber, initial, previous, onSave, onCancel, onDelete }: Props) {
  const [draft, setDraft] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      players.map((p) => {
        const e = initial?.byPlayer[p.id]
        return [p.id, { center: e?.center ?? null, blitzLeft: e?.blitzLeft ?? null }]
      }),
    ),
  )

  const set = (id: string, patch: Partial<Draft>) => setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }))

  const missingBlitz = players.filter((p) => draft[p.id].blitzLeft === null)
  const missingCenter = players.filter((p) => draft[p.id].center === null)
  const complete = missingBlitz.length === 0 && missingCenter.length === 0
  const nobodyBlitzed = missingBlitz.length === 0 && players.every((p) => draft[p.id].blitzLeft! > 0)

  const who = (ps: Player[]) => (ps.length === 1 ? ps[0].name : `${ps.length} players`)
  const saveLabel = missingBlitz.length
    ? `Set Blitz pile for ${who(missingBlitz)}`
    : missingCenter.length
      ? `Set center for ${who(missingCenter)}`
      : 'Save round'

  const startCenter = (id: string) =>
    Math.min(DECK_SIZE, previous?.byPlayer[id]?.center ?? TYPICAL_CENTER)

  const save = () => {
    if (!complete) return
    onSave({
      byPlayer: Object.fromEntries(
        players.map((p) => [p.id, { center: draft[p.id].center!, blitzLeft: draft[p.id].blitzLeft! }]),
      ),
    })
  }

  return (
    <div className="round-form">
      <p className="hint">
        {initial ? 'Editing' : 'Scoring'} round {roundNumber}. For each player, tap how many cards are left in their Blitz pile, then
        enter how many of their cards made it to the center.
      </p>

      {players.map((p) => {
        const d = draft[p.id]
        const pts =
          d.blitzLeft === null || d.center === null ? null : roundPoints({ center: d.center, blitzLeft: d.blitzLeft })
        return (
          <section
            key={p.id}
            className="card player-entry"
            // Selections in this player's card use their deck colour.
            style={{ '--player': p.color, '--fill': p.color, '--on-fill': inkOn(p.color) } as React.CSSProperties}
          >
            <div className="player-entry-head">
              <PlayerMark player={p} size={28} />
              <h2>{p.name}</h2>
              <span className={`round-pts ${pts === null ? 'pending' : pts < 0 ? 'neg' : 'pos'}`}>
                {pts === null ? '—' : signed(pts)}
              </span>
            </div>

            <div className="field">
              <div className="field-label">
                Left in Blitz pile <span className="muted">−2 each</span>
              </div>
              <div className="chips" role="radiogroup" aria-label={`${p.name} Blitz pile cards left`}>
                {Array.from({ length: BLITZ_PILE_SIZE + 1 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={d.blitzLeft === n}
                    className={`chip ${d.blitzLeft === n ? 'selected' : ''} ${n === 0 ? 'blitz' : ''}`}
                    onClick={() => set(p.id, { blitzLeft: n })}
                  >
                    {n === 0 ? 'Blitz!' : n}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <div className="field-label">
                Cards in center <span className="muted">+1 each{d.center === null && ' · swipe or tap to set'}</span>
              </div>
              <ScrollPicker
                label={`${p.name} cards in center`}
                value={d.center}
                start={startCenter(p.id)}
                onChange={(n) => set(p.id, { center: n })}
                max={Math.max(DECK_SIZE, d.center ?? 0)}
              />
            </div>
          </section>
        )
      })}

      {nobodyBlitzed && <p className="hint warn">No one has 0 left in their Blitz pile. That&apos;s fine if the round stalled out.</p>}

      {onDelete && (
        <button className="btn danger-text" onClick={onDelete}>
          Delete this round
        </button>
      )}

      <div className="action-bar">
        <button className="btn secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" onClick={save} disabled={!complete}>
          {saveLabel}
        </button>
      </div>
    </div>
  )
}
