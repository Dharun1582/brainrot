import { useState, useEffect } from 'react'

export default function UsernamePrompt({ onSubmit, onCancel }) {
  const [input, setInput] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    // Prevent body scroll when modal is open
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = input.trim().toLowerCase()
    
    if (!trimmed) {
      setError('Username is required')
      return
    }
    
    if (trimmed.length < 3) {
      setError('Username must be at least 3 characters')
      return
    }
    
    if (trimmed.length > 20) {
      setError('Username must be 20 characters or less')
      return
    }
    
    if (!/^[a-z0-9_]+$/.test(trimmed)) {
      setError('Only lowercase letters, numbers, and underscores allowed')
      return
    }
    
    onSubmit(trimmed)
  }

  return (
    <>
      <style>{`
        .username-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          padding: 20px;
        }
        .username-modal {
          background: #f5f0e8;
          border: 4px solid #111;
          border-radius: 20px;
          box-shadow: 8px 8px 0 #111;
          padding: 32px;
          max-width: 400px;
          width: 100%;
          animation: modalPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes modalPop {
          from { transform: scale(0.8); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .username-modal-title {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1.8rem;
          color: #111;
          margin: 0 0 8px 0;
          text-align: center;
        }
        .username-modal-subtitle {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          color: #555;
          margin: 0 0 24px 0;
          text-align: center;
        }
        .username-modal-input {
          font-family: 'DM Sans', sans-serif;
          font-size: 1rem;
          padding: 12px 16px;
          border: 3px solid #111;
          border-radius: 12px;
          background: #fff;
          box-shadow: 3px 3px 0 #111;
          outline: none;
          width: 100%;
          box-sizing: border-box;
          text-align: center;
        }
        .username-modal-input:focus {
          box-shadow: 5px 5px 0 #111;
        }
        .username-modal-error {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          color: #FF6B6B;
          margin: 8px 0 0 0;
          text-align: center;
          min-height: 20px;
        }
        .username-modal-btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          padding: 12px 24px;
          border: 3px solid #111;
          border-radius: 999px;
          background: #FFD93D;
          color: #111;
          cursor: pointer;
          box-shadow: 4px 4px 0 #111;
          width: 100%;
          margin-top: 16px;
          transition: transform 0.15s, box-shadow 0.15s;
        }
        .username-modal-btn:hover {
          transform: translateY(-2px);
          box-shadow: 6px 6px 0 #111;
        }
        .username-modal-btn.secondary {
          background: #fff;
          color: #111;
        }
        .username-modal-btn.secondary:hover {
          background: #f5f0e8;
        }
        .username-modal-hint {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.75rem;
          color: #888;
          margin: 12px 0 0 0;
          text-align: center;
        }
        .button-group {
          display: flex;
          gap: 8px;
          margin-top: 16px;
        }
      `}</style>

      <div className="username-modal-overlay">
        <div className="username-modal">
          <h1 className="username-modal-title">Welcome, Brainrotter! 🥀</h1>
          <p className="username-modal-subtitle">Choose your username to get started</p>
          
          <form onSubmit={handleSubmit}>
            <input
              className="username-modal-input"
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value.toLowerCase())
                setError('')
              }}
              placeholder="Enter username..."
              autoFocus
              maxLength={20}
            />
            <div className="username-modal-error">{error}</div>
            <p className="username-modal-hint">
              3-20 characters • Lowercase letters, numbers, underscores only
            </p>
            <div className="button-group">
              {onCancel && (
                <button 
                  type="button" 
                  className="username-modal-btn secondary" 
                  onClick={onCancel}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="username-modal-btn" style={{ flex: 1 }}>
                {onCancel ? 'Save' : "Let's Go"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
