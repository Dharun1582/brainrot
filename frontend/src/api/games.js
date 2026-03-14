const API = import.meta.env.VITE_API_URL ?? ''

let gamesCache = null

export async function fetchGames() {
  if (gamesCache) return gamesCache

  const res = await fetch(`${API}/games`)
  if (!res.ok) {
    throw new Error('Failed to load games metadata')
  }
  const data = await res.json()

  // Normalise to map by name for easy lookup
  const byName = {}
  for (const g of data.games ?? []) {
    byName[g.name] = g
  }
  gamesCache = byName
  return gamesCache
}

export async function fetchGame(name) {
  const games = await fetchGames()
  return games[name] ?? null
}

/**
 * Get tag and color for a game and score from the backend (uses DB tagRanges).
 * @param {string} gameName - e.g. 'dino-run', 'draw-perfect-circle', 'reaction-time'
 * @param {number} score - Final score (or avg ms for reaction-time)
 * @returns {Promise<{ tag: string, color: string, msg?: string }>}
 */
export async function fetchTagForScore(gameName, score) {
  const res = await fetch(`${API}/games/${encodeURIComponent(gameName)}/tag?score=${encodeURIComponent(score)}`)
  if (!res.ok) {
    throw new Error(res.status === 404 ? 'Game not found' : 'Failed to get tag')
  }
  return res.json()
}

