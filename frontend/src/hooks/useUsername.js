import { useState, useEffect } from 'react'

const USERNAME_KEY = 'brainrotter_username'

export function useUsername() {
  const [username, setUsername] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const stored = localStorage.getItem(USERNAME_KEY)
    if (stored) {
      setUsername(stored)
    }
    setIsLoading(false)
  }, [])

  const saveUsername = (name) => {
    const trimmed = name.trim()
    if (trimmed) {
      localStorage.setItem(USERNAME_KEY, trimmed)
      setUsername(trimmed)
    }
  }

  return { username, saveUsername, isLoading }
}
