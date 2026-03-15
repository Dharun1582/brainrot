import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchSomethingToPonder } from '../api/index.js'
import Leaderboard from '../components/Leaderboard'
import TableSkeleton from '../components/TableSkeleton'
import { shareWithLink } from '../lib/shareScore'

/** Games that have no leaderboard (no scores table). Excluded from Leaderboards page and its filter. */
const GAMES_WITHOUT_LEADERBOARD = ['biggest-joke', 'say-no', 'canvas']

/** Turn game name (kebab-case) into title (Title Case). */
function nameToTitle(name) {
  return (name || '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

function hasLeaderboard(gameName) {
  return !GAMES_WITHOUT_LEADERBOARD.includes(gameName)
}

export default function Leaderboards() {
  const { user, logout, authFetch } = useAuth()
  const [games, setGames] = useState([])
  const [gamesLoading, setGamesLoading] = useState(true)
  const [selectedGames, setSelectedGames] = useState([]) // default: all
  const [dataByGame, setDataByGame] = useState({})
  const [loading, setLoading] = useState(false)
  const [showUserDropdown, setShowUserDropdown] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [showFilterDropdown, setShowFilterDropdown] = useState(false)
  const [showUsernameEdit, setShowUsernameEdit] = useState(false)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState('')
  const [editBusy, setEditBusy] = useState(false)
  const [thought, setThought] = useState(null)
  const [thoughtLoading, setThoughtLoading] = useState(true)
  const [visible, setVisible] = useState(true)
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0)
  const [inviteMsg, setInviteMsg] = useState('')
  const dropdownRef = useRef(null)

  const username = user?.userName || ''

  const INVITE_TEXT = 'Wasting time has never been this good. Join me on Brainrot 🥀'
  async function handleInvite() {
    setInviteMsg('')
    const result = await shareWithLink({ title: 'Join Brainrot', text: INVITE_TEXT })
    if (result.message) {
      setInviteMsg(result.message)
      setTimeout(() => setInviteMsg(''), 2500)
    }
  }

  // Load games that have leaderboards; default to all selected
  useEffect(() => {
    let cancelled = false
    authFetch('/games/')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load games'))))
      .then((res) => {
        if (!cancelled && res.games?.length) {
          const leaderboardGames = res.games.filter((g) => hasLeaderboard(g.name))
          setGames(leaderboardGames)
          setSelectedGames(leaderboardGames.map((g) => g.name))
        }
      })
      .catch(() => { if (!cancelled) setGames([]) })
      .finally(() => { if (!cancelled) setGamesLoading(false) })
    return () => { cancelled = true }
  }, [authFetch])

  // Fetch leaderboards for all selected games (in parallel)
  useEffect(() => {
    if (!selectedGames.length) {
      setDataByGame({})
      return
    }
    setDataByGame((prev) => {
      const next = { ...prev }
      selectedGames.forEach((name) => {
        if (!prev[name] || prev[name] === 'loading') next[name] = 'loading'
      })
      return next
    })
    setLoading(true)
    const promises = selectedGames.map((gameName) =>
      authFetch(`/scores/leaderboard/${gameName}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => ({ gameName, data }))
        .catch(() => ({ gameName, data: null }))
    )
    Promise.all(promises).then((results) => {
      const next = {}
      results.forEach(({ gameName, data }) => {
        next[gameName] = data
      })
      setDataByGame(next)
      setLoading(false)
    })
  }, [selectedGames.join(','), leaderboardRefreshKey])

  // Something to ponder
  useEffect(() => {
    fetchSomethingToPonder()
      .then((data) => { setThought(data.thought); setVisible(true) })
      .catch(() => setThought(null))
      .finally(() => setThoughtLoading(false))
    const interval = setInterval(() => {
      fetchSomethingToPonder()
        .then((data) => { setThought(data.thought) })
        .catch(() => {})
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showFilterDropdown && dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowFilterDropdown(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [showFilterDropdown])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showUserDropdown && !e.target.closest('.user-menu')) {
        setShowUserDropdown(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [showUserDropdown])

  useEffect(() => {
    if (!showUsernameEdit) return
    const handleClickOutside = (e) => {
      if (!e.target.closest('.username-modal') && !e.target.closest('.username-modal-overlay')) {
        setShowUsernameEdit(false)
      }
    }
    const id = setTimeout(() => document.addEventListener('click', handleClickOutside), 0)
    return () => {
      clearTimeout(id)
      document.removeEventListener('click', handleClickOutside)
    }
  }, [showUsernameEdit])

  const toggleGame = (name) => {
    setSelectedGames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    )
  }

  const selectAll = () => setSelectedGames(games.map((g) => g.name))
  const clearAll = () => setSelectedGames([])

  const handleEditUsername = async (e) => {
    e.preventDefault()
    const name = editName.trim().toLowerCase()
    if (!name || name.length < 3 || name.length > 20) {
      setEditError('Username must be 3-20 characters'); return
    }
    if (!/^[a-z0-9_]+$/.test(name)) {
      setEditError('Only lowercase letters, numbers, and underscores'); return
    }
    setEditBusy(true); setEditError('')
    try {
      const res = await authFetch('/auth/me/username', {
        method: 'PUT',
        body: JSON.stringify({ userName: name }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.detail || 'Failed to update')
      }
      user.userName = name
      setEditName(name)
      setShowUsernameEdit(false)
      setLeaderboardRefreshKey((k) => k + 1)
    } catch (err) {
      setEditError(err.message)
    } finally {
      setEditBusy(false)
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=DM+Sans:wght@400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          background-color: #f5f0e8;
          background-image: radial-gradient(#ccc 1px, transparent 1px);
          background-size: 24px 24px;
          min-height: 100vh;
          overflow-x: hidden;
          max-width: 100vw;
        }
        .thought-label { font-family: 'Archivo Black', sans-serif; font-size: 0.6rem; letter-spacing: 2px; text-transform: uppercase; color: #aaa; }
        .thought-text { font-family: 'DM Sans', sans-serif; font-size: 0.95rem; color: #555; line-height: 1.6; font-style: italic; max-width: 320px; transition: opacity 0.3s ease, transform 0.3s ease; }
        .thought-skeleton { height: 13px; background: linear-gradient(90deg, #ddd 25%, #e8e3db 50%, #ddd 75%); background-size: 200% 100%; animation: shimmer 1.2s infinite; border-radius: 4px; }
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
        .hero-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; flex-wrap: wrap; min-width: 0; }
        .header-nav-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .nav-link-btn { font-family: 'Archivo Black', sans-serif; font-size: 0.75rem; padding: 8px 16px; border: 2px solid #111; border-radius: 999px; background: #fff; color: #111; text-decoration: none; box-shadow: 3px 3px 0 #111; transition: transform 0.15s, box-shadow 0.15s; white-space: nowrap; }
        .nav-link-btn:hover { transform: translateY(-2px); box-shadow: 5px 5px 0 #111; }
        .user-menu { position: relative; z-index: 100; }
        .user-menu-btn { font-family: 'Archivo Black', sans-serif; font-size: 0.75rem; padding: 8px 16px; border: 3px solid #111; border-radius: 999px; background: #fff; color: #111; cursor: pointer; box-shadow: 3px 3px 0 #111; transition: transform 0.15s, box-shadow 0.15s; display: flex; align-items: center; gap: 6px; }
        .user-menu-btn:hover { transform: translateY(-2px); box-shadow: 5px 5px 0 #111; }
        .user-menu-dropdown { position: absolute; top: calc(100% + 8px); right: 0; z-index: 1000; background: #fff; border: 3px solid #111; border-radius: 12px; box-shadow: 4px 4px 0 #111; min-width: 180px; overflow: hidden; animation: dropdownSlide 0.2s ease; }
        @keyframes dropdownSlide { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        .dropdown-item { font-family: 'DM Sans', sans-serif; font-size: 0.85rem; padding: 12px 16px; cursor: pointer; border: none; background: none; width: 100%; text-align: left; transition: background 0.15s; display: flex; align-items: center; gap: 8px; color: #111; }
        .dropdown-item:hover { background: #f5f0e8; }
        .dropdown-divider { height: 2px; background: #eee; margin: 0; }
        .hamburger-btn { display: none; }
        @media (max-width: 768px) {
          .header-nav-row { display: none; }
          .hamburger-btn {
            display: flex !important;
            width: 44px;
            height: 44px;
            align-items: center;
            justify-content: center;
            border: 3px solid #111;
            border-radius: 12px;
            background: #fff;
            cursor: pointer;
            box-shadow: 3px 3px 0 #111;
            flex-direction: column;
            gap: 5px;
            padding: 10px;
          }
          .hamburger-btn span {
            display: block;
            width: 20px;
            height: 3px;
            background: #111;
            border-radius: 2px;
            transition: transform 0.2s, opacity 0.2s;
          }
          .hamburger-btn.open span:nth-child(1) { transform: translateY(8px) rotate(45deg); }
          .hamburger-btn.open span:nth-child(2) { opacity: 0; }
          .hamburger-btn.open span:nth-child(3) { transform: translateY(-8px) rotate(-45deg); }
          .mobile-menu-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 200; animation: lbFadeIn 0.2s ease; }
          .mobile-menu-panel {
            position: fixed; top: 0; right: 0;
            width: min(280px, 85vw);
            max-height: 100dvh;
            height: 100%;
            background: #f5f0e8;
            border-left: 3px solid #111;
            box-shadow: -6px 0 0 #111;
            z-index: 201;
            padding: 24px 20px;
            padding-top: max(24px, env(safe-area-inset-top));
            padding-bottom: max(24px, env(safe-area-inset-bottom));
            padding-right: max(20px, env(safe-area-inset-right));
            display: flex;
            flex-direction: column;
            gap: 8px;
            overflow-y: auto;
            overflow-x: hidden;
            animation: lbSlideIn 0.25s ease;
            -webkit-overflow-scrolling: touch;
          }
          @keyframes lbFadeIn { from { opacity: 0; } to { opacity: 1; } }
          @keyframes lbSlideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }
          .mobile-menu-item {
            font-family: 'DM Sans', sans-serif;
            font-size: 1rem;
            padding: 14px 16px;
            border-radius: 12px;
            border: 2px solid #111;
            background: #fff;
            color: #111;
            text-align: left;
            cursor: pointer;
            text-decoration: none;
            display: flex;
            align-items: center;
            gap: 12px;
            box-shadow: 3px 3px 0 #111;
            transition: transform 0.1s, box-shadow 0.1s;
          }
          .mobile-menu-item:hover, .mobile-menu-item:active { transform: translateY(-1px); box-shadow: 4px 4px 0 #111; }
        }
        .lb-filter-wrap { position: relative; display: inline-block; }
        .lb-filter-trigger {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.85rem;
          padding: 14px 22px;
          border: 3px solid #111;
          border-radius: 999px;
          background: #fff;
          color: #111;
          cursor: pointer;
          box-shadow: 4px 4px 0 #111;
          transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
          display: inline-flex;
          align-items: center;
          gap: 10px;
        }
        .lb-filter-trigger:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; background: #FFD93D; }
        .lb-filter-trigger.open { background: #FFD93D; box-shadow: 4px 4px 0 #111; }
        .lb-filter-panel {
          position: absolute;
          top: calc(100% + 12px);
          left: 0;
          min-width: 280px;
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 8px 8px 0 #111;
          z-index: 50;
          overflow: hidden;
          animation: dropdownSlide 0.2s ease;
        }
        .lb-filter-actions { display: flex; gap: 0; border-bottom: 3px solid #111; }
        .lb-filter-select-all, .lb-filter-clear-all {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.75rem;
          padding: 14px 18px;
          border: none;
          flex: 1;
          text-align: center;
          cursor: pointer;
          color: #111;
          transition: background 0.15s, color 0.15s;
        }
        .lb-filter-select-all { background: #6BCB77; color: #111; }
        .lb-filter-select-all:hover { background: #4cdb5e; filter: brightness(1.05); }
        .lb-filter-clear-all { background: #f5f0e8; border-left: 3px solid #111; }
        .lb-filter-clear-all:hover { background: #e8e3db; }
        .lb-filter-option {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          padding: 12px 18px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 12px;
          color: #111;
          transition: background 0.15s;
          border: none;
          width: 100%;
          text-align: left;
          background: #fff;
          border-bottom: 1px solid #eee;
        }
        .lb-filter-option:last-child { border-bottom: none; }
        .lb-filter-option:hover { background: #FFF9E6; }
        .lb-filter-option input { width: 18px; height: 18px; accent-color: #111; cursor: pointer; flex-shrink: 0; }
        .lb-chip-wrap { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 16px; }
        .lb-chip {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          padding: 8px 14px 8px 16px;
          border: 2px solid #111;
          border-radius: 999px;
          background: linear-gradient(180deg, #fff 0%, #f5f0e8 100%);
          color: #111;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          box-shadow: 3px 3px 0 #111;
          transition: transform 0.1s, box-shadow 0.1s;
        }
        .lb-chip:hover { transform: translateY(-1px); box-shadow: 4px 4px 0 #111; }
        .lb-chip-x { cursor: pointer; font-size: 1.1rem; line-height: 1; opacity: 0.85; padding: 0 4px; border-radius: 6px; font-weight: bold; }
        .lb-chip-x:hover { background: #FF6B6B; color: #fff; opacity: 1; }
        .lb-filter-label-text { font-family: 'Archivo Black', sans-serif; font-size: 0.7rem; letter-spacing: 1.5px; text-transform: uppercase; color: #666; margin-bottom: 10px; }
        .lb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(460px, 1fr)); gap: 24px; }
        @media (max-width: 520px) {
          .lb-grid { grid-template-columns: 1fr; min-width: 0; }
        }
        .lb-card-wrap { background: #fff; border: 3px solid #111; border-radius: 16px; box-shadow: 4px 4px 0 #111; overflow: hidden; min-width: 0; }
        .lb-card-title { font-family: 'Archivo Black', sans-serif; font-size: 1rem; padding: 14px 16px; background: #111; color: #fff; }
        .lb-card-body { padding: 0; }
        .username-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 20px; }
        .username-modal { background: #f5f0e8; border: 4px solid #111; border-radius: 20px; box-shadow: 8px 8px 0 #111; padding: 32px; max-width: 400px; width: 100%; animation: modalPop 0.3s cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes modalPop { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .username-modal-input { font-family: 'DM Sans', sans-serif; font-size: 1rem; padding: 12px 16px; border: 3px solid #111; border-radius: 12px; background: #fff; box-shadow: 3px 3px 0 #111; outline: none; width: 100%; box-sizing: border-box; text-align: center; }
        .username-modal-btn { font-family: 'Archivo Black', sans-serif; font-size: 1rem; padding: 12px 24px; border: 3px solid #111; border-radius: 999px; background: #FFD93D; color: #111; cursor: pointer; box-shadow: 4px 4px 0 #111; transition: transform 0.15s, box-shadow 0.15s; }
        .username-modal-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .username-modal-btn.secondary { background: #fff; }
        @media (max-width: 768px) { .user-menu-btn { font-size: 0.7rem; padding: 6px 12px; } .nav-link-btn { font-size: 0.7rem; padding: 6px 12px; } }
      `}</style>

      {/* Username edit modal — portaled so it's always on top and works from dropdown/mobile */}
      {showUsernameEdit && createPortal(
        <div className="username-modal-overlay" onClick={() => setShowUsernameEdit(false)}>
          <div className="username-modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.4rem', marginBottom: '16px', textAlign: 'center' }}>Edit Username</h2>
            <form onSubmit={handleEditUsername}>
              <input className="username-modal-input" value={editName} onChange={(e) => { setEditName(e.target.value.toLowerCase()); setEditError(''); }} maxLength={20} autoFocus />
              <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.85rem', color: '#FF6B6B', textAlign: 'center', minHeight: '20px', margin: '8px 0' }}>{editError}</div>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.75rem', color: '#888', textAlign: 'center', marginBottom: '12px' }}>3-20 characters • Lowercase letters, numbers, underscores only</p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="username-modal-btn secondary" style={{ flex: 1 }} onClick={() => setShowUsernameEdit(false)}>Cancel</button>
                <button type="submit" className="username-modal-btn" style={{ flex: 1 }} disabled={editBusy}>{editBusy ? '...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Header: no overflow so username dropdown is not clipped */}
      <div style={{ width: '100%', maxWidth: '100vw', padding: 'clamp(12px, 3vw, 20px) clamp(16px, 4vw, 48px)', overflow: 'visible' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', minWidth: 0, overflow: 'visible' }}>
          <div className="hero-row" style={{ alignItems: 'flex-start' }}>
            <div>
              <div className="header-badge-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
                <span style={{ background: '#FF6B6B', color: '#fff', fontFamily: '"Archivo Black", sans-serif', fontSize: '0.7rem', letterSpacing: '2.5px', padding: '4px 12px', borderRadius: '999px', border: '2px solid #111', textTransform: 'uppercase' }}>
                  time wasters
                </span>
                <button type="button" className={`hamburger-btn ${showMobileMenu ? 'open' : ''}`} onClick={() => setShowMobileMenu((s) => !s)} aria-label="Menu" aria-expanded={showMobileMenu}>
                  <span /><span /><span />
                </button>
              </div>
              <h1 style={{ fontFamily: '"Archivo Black", sans-serif', fontSize: 'clamp(2.8rem, 7vw, 5rem)', color: '#111', letterSpacing: '-2px', lineHeight: 1, marginBottom: '8px' }}>
                🏆 Leaderboards
              </h1>
              <p style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '1rem', color: '#555', margin: 0 }}>
                Top 10 per game. By default all games are shown. Filter to narrow down.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', alignItems: 'flex-end', maxWidth: '320px' }}>
              <div className="header-nav-row">
                <Link to="/" className="nav-link-btn"><span style={{ marginRight: '6px' }} aria-hidden>🏠</span> Dashboard</Link>
                <div className="user-menu">
                  <button className="user-menu-btn" onClick={() => setShowUserDropdown(!showUserDropdown)}>
                    <span>{username ? `@${username}` : 'Set Name'}</span>
                    <span style={{ fontSize: '0.7rem' }}>▼</span>
                  </button>
                  {showUserDropdown && (
                    <div className="user-menu-dropdown">
                      <button type="button" className="dropdown-item" onClick={() => { handleInvite(); setShowUserDropdown(false); }}>
                        <span>📨</span><span>Invite friends</span>
                      </button>
                      <button type="button" className="dropdown-item" onClick={() => { setEditName(username); setEditError(''); setShowUsernameEdit(true); setShowUserDropdown(false); }}>
                        <span>✏️</span><span>Edit Username</span>
                      </button>
                      <div className="dropdown-divider" />
                      <button className="dropdown-item" onClick={() => { logout(); setShowUserDropdown(false); }}>
                        <span>🚪</span><span>Logout</span>
                      </button>
                    </div>
                  )}
                </div>
                {inviteMsg && <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.8rem', color: '#6BCB77', alignSelf: 'center' }}>{inviteMsg}</span>}
              </div>
              {showMobileMenu && (
                <>
                  <div className="mobile-menu-overlay" onClick={() => setShowMobileMenu(false)} aria-hidden />
                  <div className="mobile-menu-panel">
                    <Link to="/" className="mobile-menu-item" onClick={() => setShowMobileMenu(false)}>🏠 Dashboard</Link>
                    <button type="button" className="mobile-menu-item" onClick={() => { handleInvite(); setShowMobileMenu(false); }}>📨 Invite friends</button>
                    <button type="button" className="mobile-menu-item" onClick={() => { setEditName(username); setEditError(''); setShowUsernameEdit(true); setShowMobileMenu(false); }}>✏️ Edit Username</button>
                    <button type="button" className="mobile-menu-item" onClick={() => { logout(); setShowMobileMenu(false); }}>🚪 Logout</button>
                    {inviteMsg && <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.85rem', color: '#6BCB77', margin: '8px 0 0', padding: '0 16px' }}>{inviteMsg}</p>}
                  </div>
                </>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
                <span className="thought-label">✦ something to ponder</span>
                {thoughtLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div className="thought-skeleton" style={{ width: '100%' }} />
                    <div className="thought-skeleton" style={{ width: '75%' }} />
                  </div>
                ) : thought ? (
                  <p className="thought-text" style={{ opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(6px)' }}>
                    "{thought}"
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '1100px', width: '100%', margin: '0 auto', padding: 'clamp(24px, 5vw, 40px) clamp(16px, 4vw, 32px)', overflowX: 'hidden', minWidth: 0 }}>
        {/* Filter: no box, just label + trigger + chips */}
        {!gamesLoading && games.length > 0 && (
          <div style={{ marginBottom: '28px' }}>
            <p className="lb-filter-label-text">Filter by game</p>
            <div ref={dropdownRef} className="lb-filter-wrap">
              <button
                type="button"
                className={`lb-filter-trigger ${showFilterDropdown ? 'open' : ''}`}
                onClick={() => setShowFilterDropdown((s) => !s)}
                aria-expanded={showFilterDropdown}
              >
                <span aria-hidden>{showFilterDropdown ? '▲' : '▼'}</span>
                <span>{showFilterDropdown ? 'Close' : 'Pick games'}</span>
              </button>
              {showFilterDropdown && (
                <div className="lb-filter-panel">
                  <div className="lb-filter-actions">
                    <button type="button" className="lb-filter-select-all" onClick={selectAll}>✓ Select all</button>
                    <button type="button" className="lb-filter-clear-all" onClick={clearAll}>Clear all</button>
                  </div>
                  {games.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      className="lb-filter-option"
                      onClick={() => toggleGame(g.name)}
                    >
                      <input type="checkbox" checked={selectedGames.includes(g.name)} readOnly />
                      {nameToTitle(g.name)}
                    </button>
                  ))}
                </div>
              )}
              {selectedGames.length > 0 && (
                <div className="lb-chip-wrap">
                  {selectedGames.map((name) => (
                    <span key={name} className="lb-chip">
                      {nameToTitle(name)}
                      <span className="lb-chip-x" onClick={() => toggleGame(name)} aria-label="Remove">×</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Leaderboard grid */}
        <div className="lb-grid" style={{ marginTop: '32px' }}>
          {selectedGames.length === 0 && !gamesLoading && (
            <p style={{ fontFamily: "'DM Sans', sans-serif", color: '#888', gridColumn: '1 / -1' }}>Select at least one game above.</p>
          )}
          {selectedGames.map((gameName) => {
            const data = dataByGame[gameName]
            const entries = (data && data !== 'loading' && data.entries)
              ? data.entries.map((e) => ({ name: e.name, tag: e.tag, score: e.score, tagColor: e.tagColor }))
              : []
            const scoreUnit = (data && data !== 'loading' && data.scoreUnit) ? data.scoreUnit : ''
            return (
              <div key={gameName} className="lb-card-wrap">
                <div className="lb-card-title">{nameToTitle(gameName)}</div>
                <div className="lb-card-body">
                  {data === 'loading' || (data && !data.entries) ? (
                    <TableSkeleton columns={4} rows={5} />
                  ) : entries.length === 0 ? (
                    <p style={{ fontFamily: "'DM Sans', sans-serif", padding: '24px', color: '#888', textAlign: 'center', margin: 0 }}>No scores yet. Be the first!</p>
                  ) : (
                    <Leaderboard entries={entries} scoreUnit={scoreUnit} embedded shareGameName={nameToTitle(gameName)} shareUsername={username} currentUsername={username} />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
