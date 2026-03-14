import { useState, useCallback, useEffect, useRef } from 'react'

/**
 * Fetches the current user's single personal best for a game.
 * @param {string} gameName - e.g. 'draw-perfect-circle', 'dino-run'
 * @param {{ user: { id: string } | null, authFetch: (url: string, opts?: RequestInit) => Promise<Response> }}
 * @returns {{ entry: { score: number, tag: string, tagColor: string, achievedAt?: string } | null, scoreUnit: string, loading: boolean, error: string | null, refresh: () => Promise<void> }}
 */
export function usePersonalBest(gameName, { user, authFetch }) {
  const [entry, setEntry] = useState(null)
  const [scoreUnit, setScoreUnit] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const initialLoadDone = useRef(false)

  const fetchPb = useCallback(async () => {
    if (!user?.id || !authFetch || !gameName) {
      setEntry(null)
      setScoreUnit('')
      setLoading(false)
      initialLoadDone.current = true
      return
    }
    if (!initialLoadDone.current) setLoading(true)
    setError(null)
    try {
      const res = await authFetch(`/scores/personal-best/${encodeURIComponent(gameName)}`)
      if (!res.ok) {
        setEntry(null)
        setScoreUnit('')
        return
      }
      const data = await res.json()
      setEntry(data.entry ?? null)
      setScoreUnit(data.scoreUnit ?? '')
    } catch (e) {
      setError(e?.message ?? 'Failed to load personal best')
      setEntry(null)
      setScoreUnit('')
    } finally {
      setLoading(false)
      initialLoadDone.current = true
    }
  }, [gameName, user?.id, authFetch])

  useEffect(() => {
    initialLoadDone.current = false
    fetchPb()
  }, [fetchPb])

  return { entry, scoreUnit, loading, error, refresh: fetchPb }
}
