import { useState, useEffect, useCallback } from 'react'

export function useLeaderboard(storageKey, maxEntries = 10, sortAscending = false) {
  const [leaderboard, setLeaderboard] = useState([])

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        setLeaderboard(JSON.parse(stored))
      } catch (e) {
        console.error('Failed to parse leaderboard:', e)
      }
    }
  }, [storageKey])

  // Add entry and persist
  const addEntry = useCallback((entry) => {
    setLeaderboard(prev => {
      const updated = [...prev, entry]
        .sort((a, b) => {
          // Handle special score formats like '>999'
          const aScore = typeof a.score === 'string' && a.score.startsWith('>') ? 9999 : a.score
          const bScore = typeof b.score === 'string' && b.score.startsWith('>') ? 9999 : b.score
          
          return sortAscending ? aScore - bScore : bScore - aScore
        })
        .slice(0, maxEntries)
      localStorage.setItem(storageKey, JSON.stringify(updated))
      return updated
    })
  }, [storageKey, maxEntries, sortAscending])

  // Clear leaderboard
  const clearLeaderboard = useCallback(() => {
    setLeaderboard([])
    localStorage.removeItem(storageKey)
  }, [storageKey])

  return { leaderboard, addEntry, clearLeaderboard }
}
