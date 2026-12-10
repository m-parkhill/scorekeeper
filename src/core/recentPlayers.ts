/** Remembers player names used recently so setup is a couple of taps. */
const KEY = 'scorekeeper:v1:recentPlayers'
const MAX = 16

/** The stored list as raw JSON: a stable value for useSyncExternalStore. */
export function readRecentPlayersRaw(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function parseRecentPlayers(raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function getRecentPlayers(): string[] {
  return parseRecentPlayers(readRecentPlayersRaw())
}

export function rememberPlayers(names: string[]) {
  const seen = new Set<string>()
  const merged = [...names, ...getRecentPlayers()].filter((n) => {
    const k = n.trim().toLowerCase()
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
  try {
    localStorage.setItem(KEY, JSON.stringify(merged.slice(0, MAX)))
  } catch {
    /* ignore */
  }
}
