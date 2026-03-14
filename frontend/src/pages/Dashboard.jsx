import { useEffect, useState } from 'react'
import PageCard from '../components/PageCard'
import { fetchSomethingToPonder } from '../api/index.js'
import { useAuth } from '../context/AuthContext'

const pages = [
  {
    title: 'Draw Perfect Circle',
    description: 'Draw a circle as perfectly as you can and get brutally judged.',
    route: '/draw-perfect-circle',
    rotatedText: 'ROUND!',
    color: '#FFD93D',
    tag: 'hand-eye',
  },
  {
    title: 'Say No',
    description: 'Say no without saying no.',
    route: '/say-no',
    rotatedText: '...',
    color: '#cf2d0c',
    tag: 'social',
  },
  {
    title: 'Reaction Time',
    description: 'How fast are you really? Click when you see green.',
    route: '/reaction-time',
    rotatedText: 'GO!',
    color: '#f60000',
    tag: 'reflex',
  },
  {
    title: 'Do Not',
    description: "Do not click the button. Just... don't.",
    route: '/do-not',
    rotatedText: "DON'T!",
    color: '#FF6B6B',
    tag: 'patience',
  },
  {
    title: 'Biggest Joke',
    description: 'Researchers have studied it for years. The answer will shock you.',
    route: '/biggest-joke',
    rotatedText: 'LOL',
    color: '#a259f7',
    tag: 'ragebait',
  },
  {
    title: 'Pixel Breaker',
    description: 'Click to destroy. Watch the chaos unfold.',
    route: '/pixel-breaker',
    rotatedText: 'CHAOS!',
    color: '#ffffff',
    tag: 'destruction',
  },
  {
    title: 'Dino Run',
    description: 'Jump. Survive. Become the dino.',
    route: '/dino-run',
    rotatedText: 'JUMP!',
    color: '#6BCB77',
    tag: 'runner',
  },
  {
    title: 'Fill the Glass',
    description: "Hold to pour. Stop at the line. Don't spill.",
    route: '/fill-the-glass',
    rotatedText: 'POUR!',
    color: '#74C0FC',
    tag: 'precision',
  },
  {
    title: 'Zig Zag',
    description: 'Zig, Zag, or Hit the Bag. How long can you stay on track?',
    route: '/zig-zag',
    rotatedText: 'ZIG!',
    color: '#4ECDC4',
    tag: 'reflex',
  },
]

export default function Dashboard() {
  const { user, logout, authFetch } = useAuth()
  const [thought, setThought] = useState(null)
  const [thoughtLoading, setThoughtLoading] = useState(true)
  const [visible, setVisible] = useState(true)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showUsernameEdit, setShowUsernameEdit] = useState(false)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState('')
  const [editBusy, setEditBusy] = useState(false)

  const username = user?.userName || ''

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showDropdown && !e.target.closest('.user-menu')) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [showDropdown])

  const handleEditUsername = async (e) => {
    e.preventDefault()
    const name = editName.trim()
    if (!name || name.length < 3 || name.length > 20) {
      setEditError('Username must be 3-20 characters'); return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(name)) {
      setEditError('Only letters, numbers, and underscores'); return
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
      setShowUsernameEdit(false)
    } catch (err) {
      setEditError(err.message)
    } finally {
      setEditBusy(false)
    }
  }

  async function loadThought() {
    try {
      const data = await fetchSomethingToPonder()
      setVisible(false)
      setTimeout(() => {
        setThought(data.thought)
        setVisible(true)
      }, 300)
    } catch {
      // silently fail
    }
  }

  useEffect(() => {
    // Initial load
    fetchSomethingToPonder()
      .then(data => {
        setThought(data.thought)
        setVisible(true)
      })
      .catch(() => setThought(null))
      .finally(() => setThoughtLoading(false))

    // Rotate every 10 seconds
    const interval = setInterval(() => {
      loadThought()
    }, 30000)

    return () => clearInterval(interval)
  }, [])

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
        }

        .card-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 16px;
        }

        @media (max-width: 480px) {
          .card-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
          }
        }

        .thought-label {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.6rem;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #aaa;
        }

        .thought-text {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.95rem;
          color: #555;
          line-height: 1.6;
          font-style: italic;
          max-width: 340px;
          transition: opacity 0.3s ease, transform 0.3s ease;
        }

        .thought-skeleton {
          height: 13px;
          background: linear-gradient(90deg, #ddd 25%, #e8e3db 50%, #ddd 75%);
          background-size: 200% 100%;
          animation: shimmer 1.2s infinite;
          border-radius: 4px;
        }

        .hero-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 24px;
          flex-wrap: wrap;
        }

        @keyframes shimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }

        .user-menu {
          position: absolute;
          top: 24px;
          right: 24px;
          z-index: 100;
        }
        .user-menu-btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.75rem;
          padding: 8px 16px;
          border: 3px solid #111;
          border-radius: 999px;
          background: #fff;
          color: #111;
          cursor: pointer;
          box-shadow: 3px 3px 0 #111;
          transition: transform 0.15s, box-shadow 0.15s;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .user-menu-btn:hover {
          transform: translateY(-2px);
          box-shadow: 5px 5px 0 #111;
        }
        .user-menu-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          background: #fff;
          border: 3px solid #111;
          border-radius: 12px;
          box-shadow: 4px 4px 0 #111;
          min-width: 180px;
          overflow: hidden;
          animation: dropdownSlide 0.2s ease;
        }
        @keyframes dropdownSlide {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .dropdown-item {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          padding: 12px 16px;
          cursor: pointer;
          border: none;
          background: none;
          width: 100%;
          text-align: left;
          transition: background 0.15s;
          display: flex;
          align-items: center;
          gap: 8px;
          color: #111;
        }
        .dropdown-item:hover {
          background: #f5f0e8;
        }
        .dropdown-divider {
          height: 2px;
          background: #eee;
          margin: 0;
        }
        @media (max-width: 768px) {
          .user-menu {
            top: 16px;
            right: 16px;
          }
          .user-menu-btn {
            font-size: 0.7rem;
            padding: 6px 12px;
          }
        }
      `}</style>

      {showUsernameEdit && (
        <div className="username-modal-overlay" onClick={() => setShowUsernameEdit(false)}>
          <div className="username-modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '1.4rem', marginBottom: '16px', textAlign: 'center' }}>Edit Username</h2>
            <form onSubmit={handleEditUsername}>
              <input className="username-modal-input" value={editName} onChange={e => { setEditName(e.target.value); setEditError('') }} maxLength={20} autoFocus />
              <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.85rem', color: '#FF6B6B', textAlign: 'center', minHeight: '20px', margin: '8px 0' }}>{editError}</div>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.75rem', color: '#888', textAlign: 'center', marginBottom: '12px' }}>3-20 characters • Letters, numbers, underscores only</p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="username-modal-btn secondary" style={{ flex: 1 }} onClick={() => setShowUsernameEdit(false)}>Cancel</button>
                <button type="submit" className="username-modal-btn" style={{ flex: 1 }} disabled={editBusy}>{editBusy ? '...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .username-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 20px; }
        .username-modal { background: #f5f0e8; border: 4px solid #111; border-radius: 20px; box-shadow: 8px 8px 0 #111; padding: 32px; max-width: 400px; width: 100%; animation: modalPop 0.3s cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes modalPop { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .username-modal-input { font-family: 'DM Sans', sans-serif; font-size: 1rem; padding: 12px 16px; border: 3px solid #111; border-radius: 12px; background: #fff; box-shadow: 3px 3px 0 #111; outline: none; width: 100%; box-sizing: border-box; text-align: center; }
        .username-modal-input:focus { box-shadow: 5px 5px 0 #111; }
        .username-modal-btn { font-family: 'Archivo Black', sans-serif; font-size: 1rem; padding: 12px 24px; border: 3px solid #111; border-radius: 999px; background: #FFD93D; color: #111; cursor: pointer; box-shadow: 4px 4px 0 #111; transition: transform 0.15s, box-shadow 0.15s; }
        .username-modal-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .username-modal-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .username-modal-btn.secondary { background: #fff; }
      `}</style>

      <div className="user-menu">
        <button 
          className="user-menu-btn" 
          onClick={() => setShowDropdown(!showDropdown)}
        >
          <span>{username ? `@${username}` : 'Set Name'}</span>
          <span style={{ fontSize: '0.7rem' }}>▼</span>
        </button>
        
        {showDropdown && (
          <div className="user-menu-dropdown">
            <button 
              className="dropdown-item" 
              onClick={() => { setEditName(username); setEditError(''); setShowUsernameEdit(true); setShowDropdown(false) }}
            >
              <span>✏️</span>
              <span>Edit Username</span>
            </button>
            <div className="dropdown-divider"></div>
            <button 
              className="dropdown-item" 
              onClick={() => { logout(); setShowDropdown(false) }}
            >
              <span>🚪</span>
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>

      <div style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: 'clamp(24px, 5vw, 60px) clamp(16px, 4vw, 32px)',
      }}>

        {/* Badge */}
        <div style={{ marginBottom: '14px' }}>
          <span style={{
            background: '#FF6B6B',
            color: '#fff',
            fontFamily: '"Archivo Black", sans-serif',
            fontSize: '0.7rem',
            letterSpacing: '2.5px',
            padding: '4px 12px',
            borderRadius: '999px',
            border: '2px solid #111',
            textTransform: 'uppercase',
          }}>
            time wasters
          </span>
        </div>

        {/* Hero row — heading left, thought right */}
        <div className="hero-row">

          {/* Left — title + subtitle */}
          <div>
            <h1 style={{
              fontFamily: '"Archivo Black", sans-serif',
              fontSize: 'clamp(2.8rem, 7vw, 5rem)',
              color: '#111',
              lineHeight: 1,
              letterSpacing: '-2px',
              marginBottom: '8px',
            }}>
              Brainrot 🥀
            </h1>
            <p style={{
              fontFamily: '"DM Sans", sans-serif',
              fontSize: '1rem',
              color: '#555',
            }}>
              Pick something pointless to do.
            </p>
          </div>

          {/* Right — something to ponder */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '320px' }}>
            <span className="thought-label">✦ something to ponder</span>
            {thoughtLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div className="thought-skeleton" style={{ width: '100%' }} />
                <div className="thought-skeleton" style={{ width: '75%' }} />
              </div>
            ) : thought ? (
              <p
                className="thought-text"
                style={{
                  opacity: visible ? 1 : 0,
                  transform: visible ? 'translateY(0)' : 'translateY(6px)',
                }}
              >
                "{thought}"
              </p>
            ) : null}
          </div>

        </div>

        {/* Card grid */}
        <div className="card-grid" style={{ marginTop: '40px' }}>
          {pages.map((page) => (
            <PageCard key={page.route} {...page} />
          ))}
        </div>

      </div>
    </>
  )
}