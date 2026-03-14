import { createContext, useContext, useState, useCallback } from 'react'

const NewPBContext = createContext(null)

export function NewPBProvider({ children }) {
  const [visible, setVisible] = useState(false)

  const showNewPB = useCallback(() => setVisible(true), [])
  const hide = useCallback(() => setVisible(false), [])

  return (
    <NewPBContext.Provider value={{ showNewPB }}>
      {children}
      {visible && (
        <div
          className="new-pb-overlay"
          role="dialog"
          aria-labelledby="new-pb-title"
          aria-modal="true"
        >
          <style>{`
            .new-pb-overlay {
              position: fixed;
              inset: 0;
              background: rgba(0,0,0,0.6);
              display: flex;
              align-items: center;
              justify-content: center;
              z-index: 10000;
              padding: 20px;
              animation: newPbFadeIn 0.25s ease;
            }
            @keyframes newPbFadeIn { from { opacity: 0; } to { opacity: 1; } }
            .new-pb-card {
              background: #fff;
              border: 4px solid #111;
              border-radius: 20px;
              box-shadow: 8px 8px 0 #111;
              padding: 32px;
              max-width: 340px;
              width: 100%;
              text-align: center;
              animation: newPbPop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
            }
            @keyframes newPbPop { from { transform: scale(0.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
            .new-pb-emoji { font-size: 3rem; margin-bottom: 12px; display: block; }
            .new-pb-title {
              font-family: 'Archivo Black', sans-serif;
              font-size: 1.35rem;
              color: #111;
              margin: 0 0 8px;
              line-height: 1.3;
            }
            .new-pb-sub {
              font-family: 'DM Sans', sans-serif;
              font-size: 0.95rem;
              color: #555;
              margin: 0 0 24px;
            }
            .new-pb-btn {
              font-family: 'Archivo Black', sans-serif;
              font-size: 1.1rem;
              padding: 14px 32px;
              border: 3px solid #111;
              border-radius: 999px;
              background: #FFD93D;
              color: #111;
              cursor: pointer;
              box-shadow: 4px 4px 0 #111;
              transition: transform 0.15s, box-shadow 0.15s;
            }
            .new-pb-btn:hover {
              transform: translateY(-2px);
              box-shadow: 6px 6px 0 #111;
            }
          `}</style>
          <div className="new-pb-card">
            <span className="new-pb-emoji" aria-hidden>🎉</span>
            <h2 id="new-pb-title" className="new-pb-title">
              Congratulations!!
            </h2>
            <p className="new-pb-sub">New personal best achieved!</p>
            <button type="button" className="new-pb-btn" onClick={hide}>
              Yayy!
            </button>
          </div>
        </div>
      )}
    </NewPBContext.Provider>
  )
}

export function useNewPB() {
  return useContext(NewPBContext)
}
