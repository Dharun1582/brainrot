import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { clearScoreThresholds } from '../lib/scoreCache'

const AuthContext = createContext(null)
const API = import.meta.env.VITE_API_URL ?? ''

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('access_token'))
  const [loading, setLoading] = useState(true)

  const authFetch = useCallback(async (url, opts = {}) => {
    const headers = { 'Content-Type': 'application/json', ...opts.headers }
    if (token) headers.Authorization = `Bearer ${token}`
    return fetch(`${API}${url}`, { ...opts, headers, credentials: 'include' })
  }, [token])

  const saveToken = (t) => {
    localStorage.setItem('access_token', t)
    setToken(t)
  }

  const clearAuth = () => {
    localStorage.removeItem('access_token')
    setToken(null)
    setUser(null)
    clearScoreThresholds()
  }

  useEffect(() => {
    if (!token) { setLoading(false); return }
    let cancelled = false
    fetch(`${API}/auth/me`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      credentials: 'include',
    })
      .then(r => { if (!r.ok) throw new Error(); return r.json() })
      .then(u => { if (!cancelled) setUser(u) })
      .catch(() => {
        fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' })
          .then(r => { if (!r.ok) throw new Error(); return r.json() })
          .then(d => {
            if (cancelled) return
            localStorage.setItem('access_token', d.access_token)
            setToken(d.access_token)
          })
          .catch(() => { if (!cancelled) clearAuth() })
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [token])

  const googleSignIn = async (credential) => {
    const res = await fetch(`${API}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token: credential }),
    })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      throw new Error(d.detail || 'Sign-in failed')
    }
    const data = await res.json()
    setLoading(true)
    saveToken(data.access_token)
  }

  const logout = async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {})
    clearAuth()
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, googleSignIn, logout, authFetch }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
