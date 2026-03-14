import { useState, useCallback, useEffect, useRef } from 'react'

/**
 * Fetches the current user's top 3 personal best entries for a game.
 * Only shows loading on initial fetch; background refresh keeps previous data visible to avoid UI flash.
 * @param {string} gameName - e.g. 'draw-perfect-circle', 'dino-run'
 * @param {{ user: { id: string } | null, authFetch: (url: string, opts?: RequestInit) => Promise<Response> }}
 * @returns {{ entries: Array<{ rank: number, score: number, tag: string, tagColor: string }>, scoreUnit: string, loading: boolean, error: string | null, refresh: () => Promise<void> }}
 */
export function usePersonalBest(gameName, { user, authFetch }) {
  const [entries, setEntries] = useState([])
  const [scoreUnit, setScoreUnit] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const initialLoadDone = useRef(false)

  const fetchPb = useCallback(async () => {
    if (!user?.id || !authFetch || !gameName) {
      setEntries([])
      setScoreUnit('')
      setLoading(false)
      initialLoadDone.current = true
      return
    }
    // Only show loading on first load; background refresh keeps current table visible
    if (!initialLoadDone.current) setLoading(true)
    setError(null)
    try {
      const res = await authFetch(`/scores/personal-best/${encodeURIComponent(gameName)}`)
      if (!res.ok) {
        setEntries([])
        setScoreUnit('')
        return
      }
      const data = await res.json()
      setEntries(data.entries ?? [])
      setScoreUnit(data.scoreUnit ?? '')
    } catch (e) {
      setError(e?.message ?? 'Failed to load personal best')
      setEntries([])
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

  return { entries, scoreUnit, loading, error, refresh: fetchPb }
}
