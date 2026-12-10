import type { ComponentType, ReactNode } from 'react'
import type { GameRecord, GameTypeId } from '../core/types'

/** What a game's play screen can do. Built generically by GameScreen. */
export interface GameActions<R> {
  addRound(data: R): void
  updateRound(roundId: string, data: R): void
  deleteRound(roundId: string): void
  finish(): void
  reopen(): void
  rematch(): void
}

export interface PlayProps<S, R> {
  game: GameRecord<S, R>
  actions: GameActions<R>
}

export interface SettingsFormProps<S> {
  value: S
  onChange(next: S): void
  /** Names entered so far, in seating order (blank rows excluded). */
  playerNames: string[]
}

/** Something a player is identified by in a particular game, such as a deck. */
export interface PlayerToken {
  id: string
  label: string
  /** Becomes the player's color. */
  color: string
  icon: ReactNode
}

/**
 * Each game is a self-contained module: its own settings, round data shape,
 * scoring rules and entry UX. The core app knows nothing about scoring.
 */
// `any` defaults let the registry hold games with different settings and round
// types; `unknown` can't, because the callbacks take S and R as parameters.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface GameDefinition<S = any, R = any> {
  id: GameTypeId
  name: string
  tagline: string
  minPlayers: number
  maxPlayers: number
  /** Extra player-count rule beyond min/max; returns a message if unsupported. */
  playerCountError?(count: number): string | null
  defaultSettings: S
  /**
   * If set, each player picks one of these at setup (one per player) and it
   * replaces the automatic color. Its length caps the player count.
   */
  playerTokens?: PlayerToken[]
  SettingsForm?: ComponentType<SettingsFormProps<S>>
  Play: ComponentType<PlayProps<S, R>>
  /** One-line status for the home screen's "in progress" list. */
  summarize(game: GameRecord<S, R>): string
}

export interface ComingSoonGame {
  id: GameTypeId
  name: string
  tagline: string
  comingSoon: true
}
