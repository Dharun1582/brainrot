/**
 * Client-side cache for score thresholds so we only hit the API when a score might qualify.
 * - Leaderboard: global top 10 per game → we cache the 10th-place score per game.
 * - Personal best: top 3 per user per game → we cache the 3rd-place score per user per game (keyed by userId for multi-user).
 * Cache is refreshed after submit and every 24h.
 */

const KEY = 'brainrot_score_thresholds'
const TTL_MS = 24 * 60 * 60 * 1000 // 1 day

/** Games where lower raw score is better (e.g. reaction time in ms). We store 10000-ms (0 when time>10000). */
export const LOWER_IS_BETTER_GAMES = new Set(['reaction-time'])

/**
 * @param {string} gameName
 * @param {number} rawScore - as shown in game (ms for reaction-time, points/percent for others)
 * @returns {number} score to send to API (integer, higher = better; for reaction-time we send 10000-ms, or 0 if time>10000)
 */
export function scoreForSubmit(gameName, rawScore) {
  if (LOWER_IS_BETTER_GAMES.has(gameName)) {
    const ms = typeof rawScore === 'number' ? rawScore : 9999
    if (ms > 10000) return 0
    return Math.max(0, 10000 - Math.round(ms))
  }
  return Math.round(Number(rawScore))
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {}
}

/**
 * @param {string} userId
 * @returns {{ lb: Record<string, number|null>, pb: Record<string, number|null>, _lastFullFetch: number } | null}
 */
export function getThresholds(userId) {
  const data = load()
  const lb = data.lb ?? {}
  const pbByUser = data.pbByUser ?? {}
  const pb = userId ? (pbByUser[userId] ?? {}) : {}
  const lastFetch = data._lastFullFetch ?? 0
  return { lb, pb, _lastFullFetch: lastFetch }
}

/**
 * @param {string} userId
 * @returns {boolean} true if cache is stale or empty
 */
export function shouldRefetchThresholds(userId) {
  const data = load()
  const last = data._lastFullFetch ?? 0
  if (Date.now() - last > TTL_MS) return true
  const pbByUser = data.pbByUser ?? {}
  if (userId && !pbByUser[userId]) return true
  return false
}

/**
 * Replace full thresholds (after GET /scores/thresholds).
 * @param {string} userId
 * @param {{ leaderboard: Record<string, number|null>, personalBest: Record<string, number|null> }} payload
 */
export function setThresholds(userId, payload) {
  const data = load()
  data.lb = payload.leaderboard ?? {}
  if (userId) {
    data.pbByUser = data.pbByUser ?? {}
    data.pbByUser[userId] = payload.personalBest ?? {}
  }
  data._lastFullFetch = Date.now()
  save(data)
}

/**
 * Update thresholds for a single game (after POST /scores/submit).
 * @param {string} userId
 * @param {string} gameName
 * @param {{ personalBest?: { lowestScore?: number|null }, leaderboard?: { lowestScore?: number|null } }} result
 */
export function updateThresholdsForGame(userId, gameName, result) {
  const data = load()
  if (result.leaderboard?.lowestScore !== undefined) {
    data.lb = data.lb ?? {}
    data.lb[gameName] = result.leaderboard.lowestScore
  }
  if (userId && result.personalBest?.lowestScore !== undefined) {
    data.pbByUser = data.pbByUser ?? {}
    data.pbByUser[userId] = data.pbByUser[userId] ?? {}
    data.pbByUser[userId][gameName] = result.personalBest.lowestScore
  }
  save(data)
}

/**
 * Clear all cached thresholds (e.g. on logout so another user on same machine doesn't use previous user's PB).
 */
export function clearScoreThresholds() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}

/**
 * Returns whether the given (API-comparable) score might qualify for LB or PB.
 * Thresholds are stored as "lowest score that is in top 10 / top 5" (so higher than threshold = qualify for normal games).
 * For lower-is-better games we already send normalized score, so threshold is also normalized → same rule: higher = better.
 * @param {number} scoreForApi - use scoreForSubmit(gameName, rawScore)
 * @param {number|null} lbThreshold
 * @param {number|null} pbThreshold
 */
export function mightQualify(scoreForApi, lbThreshold, pbThreshold) {
  const beatsLb = lbThreshold == null || scoreForApi > lbThreshold
  const beatsPb = pbThreshold == null || scoreForApi > pbThreshold
  return beatsLb || beatsPb
}
