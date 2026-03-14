import { useCallback, useEffect, useRef } from 'react'
import {
  getThresholds,
  setThresholds,
  updateThresholdsForGame,
  shouldRefetchThresholds,
  mightQualify,
  scoreForSubmit,
} from '../lib/scoreCache'
import { useNewPB } from '../context/NewPBContext'

/**
 * Hook to sync scores to the backend (personal best + leaderboard) with cache.
 * - Fetches thresholds on mount and when stale (or every 24h).
 * - submitScore(gameName, rawScore, tag) only calls the API when the score might qualify.
 * - After submit, updates local cache with returned thresholds.
 * authFetch already prepends the API base URL.
 * @param {{ user: { id: string } | null, authFetch: (url: string, opts?: RequestInit) => Promise<Response> }}
 */
export function useScoreSync({ user, authFetch }) {
  const initialFetchDone = useRef(false)
  const { showNewPB } = useNewPB() || {}

  const fetchThresholds = useCallback(async () => {
    if (!user?.id || !authFetch) return
    try {
      const res = await authFetch('/scores/thresholds')
      if (!res.ok) return
      const data = await res.json()
      setThresholds(user.id, {
        leaderboard: data.leaderboard ?? {},
        personalBest: data.personalBest ?? {},
      })
    } catch {
      // ignore
    }
  }, [user?.id, authFetch])

  // Load or refresh thresholds on mount and when user changes; also when cache is stale
  useEffect(() => {
    if (!user?.id) {
      initialFetchDone.current = false
      return
    }
    if (shouldRefetchThresholds(user.id) || !initialFetchDone.current) {
      initialFetchDone.current = true
      fetchThresholds()
    }
  }, [user?.id, fetchThresholds])

  /**
   * Call after a game ends. Only hits the API if the score might qualify for LB or PB.
   * @param {string} gameName - e.g. 'dino-run', 'reaction-time'
   * @param {number} rawScore - score as displayed (ms for reaction-time, points/percent for others)
   * @param {string} tag - from tag API
   */
  const submitScore = useCallback(
    async (gameName, rawScore, tag) => {
      if (!user?.id || !authFetch) return
      const score = scoreForSubmit(gameName, rawScore)
      const { lb, pb } = getThresholds(user.id)
      const lbThreshold = lb[gameName] ?? null
      const pbThreshold = pb[gameName] ?? null
      if (!mightQualify(score, lbThreshold, pbThreshold)) return

      try {
        const res = await authFetch('/scores/submit', {
          method: 'POST',
          body: JSON.stringify({ gameName, score, tag }),
        })
        if (!res.ok) return
        const result = await res.json()
        updateThresholdsForGame(user.id, gameName, result)
        if (result?.personalBest?.updated) showNewPB?.()
      } catch {
        // ignore
      }
    },
    [user?.id, authFetch]
  )

  return { submitScore, refreshThresholds: fetchThresholds }
}
