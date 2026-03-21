import { useRef, useState } from 'react'
import { shareWithLink } from '../lib/shareScore'

/** Unit in header only; rows show value only. Points -> "pts". */
function scoreHeaderLabel(scoreUnit) {
  if (scoreUnit === 'ms') return 'Score (ms)'
  if (scoreUnit === 's') return 'Time (h:m:s)'
  if (scoreUnit === '%' || scoreUnit === 'percent') return 'Score (%)'
  if (scoreUnit === 'wpm') return 'Score (wpm)'
  return 'Score (pts)'
}

/** Seconds to h:mm:ss (e.g. 90 -> "0:01:30"). */
function formatSecondsAsTime(seconds) {
  const n = Math.max(0, Math.floor(Number(seconds)))
  const h = Math.floor(n / 3600)
  const m = Math.floor((n % 3600) / 60)
  const s = n % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Value only for table cell (no unit). Reaction-time 10000 -> ">9999". Do-not (s) -> h:mm:ss. */
function formatScoreDisplay(score, scoreUnit) {
  if (scoreUnit === 'ms' && score === 10000) return '>9999'
  if (scoreUnit === 's') return formatSecondsAsTime(score)
  return String(score)
}

export default function Leaderboard({ entries = [], scoreUnit = '%', onClear, embedded = false, shareGameName = '', shareUsername = '', currentUsername: currentUsernameProp = '' }) {
  const [shareMsg, setShareMsg] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)
  const MAX = 10
  const visible = entries.slice(0, MAX)
  const currentUsername = (currentUsernameProp || shareUsername || '').trim().toLowerCase()

  function isCurrentUser(entryName) {
    if (!currentUsername) return false
    const entryNorm = (entryName || '').trim().toLowerCase().replace(/^@/, '')
    return entryNorm === currentUsername
  }

  function handleClear() {
    onClear?.()
    setShowConfirm(false)
    setShareMsg('Leaderboard cleared!')
    setTimeout(() => setShareMsg(''), 2000)
  }

  async function handleShare() {
    try {
      const gameLabel = shareGameName || 'Leaderboard'
      const userLabel = shareUsername ? ` @${shareUsername}` : ''
      const lines = [`My ${gameLabel} leaderboard${userLabel}`]
      visible.slice(0, 5).forEach((entry, i) => {
        const rank = i === 0 ? '1' : i === 1 ? '2' : i === 2 ? '3' : `${i + 1}`
        lines.push(`${rank}. ${entry.name} — ${formatScoreDisplay(entry.score, scoreUnit)} (${entry.tag ?? '—'})`)
      })
      const result = await shareWithLink({
        title: gameLabel,
        text: lines.join('\n'),
      })
      if (result.message) setShareMsg(result.message)
    } catch {
      setShareMsg('Share failed — try a different browser.')
    }
  }

  if (visible.length === 0) return null

  if (embedded) {
    return (
      <>
        <style>{`
          .lb-table { display: grid; grid-template-columns: minmax(28px, auto) minmax(0, 1fr) minmax(64px, auto) minmax(48px, auto); gap: 0 10px; min-width: 0; padding: 0 12px; }
          .lb-table .lb-col-header { display: contents; }
          .lb-table .lb-col-header span { padding: 8px 0; border-bottom: 2px solid #111; font-family: 'Archivo Black', sans-serif; font-size: 0.7rem; letter-spacing: 1px; text-transform: uppercase; color: #555; min-width: 0; }
          .lb-table .lb-col-header span:nth-child(1) { text-align: left; }
          .lb-table .lb-col-header span:nth-child(2) { text-align: left; }
          .lb-table .lb-col-header span:nth-child(3) { text-align: left; }
          .lb-table .lb-col-header span:nth-child(4) { text-align: right; }
          .lb-table .lb-row { display: contents; }
          .lb-table .lb-row .lb-rank { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'Archivo Black', sans-serif; font-size: 0.95rem; text-align: left; min-width: 0; }
          .lb-table .lb-row .lb-name { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'DM Sans', sans-serif; font-size: 0.9rem; color: #111; font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .lb-table .lb-row .lb-tag { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'Archivo Black', sans-serif; font-size: 0.6rem; text-transform: uppercase; letter-spacing: 1px; min-width: 0; display: flex; align-items: center; word-break: break-word; overflow-wrap: break-word; }
          .lb-table .lb-row .lb-tag span { display: inline-block; padding: 3px 8px; border-radius: 999px; border: 2px solid #111; max-width: 100%; word-break: break-word; overflow-wrap: break-word; }
          .lb-table .lb-row .lb-score { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'Archivo Black', sans-serif; font-size: 0.9rem; color: #111; white-space: nowrap; text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
          .lb-table .lb-row:last-child .lb-rank, .lb-table .lb-row:last-child .lb-name, .lb-table .lb-row:last-child .lb-tag, .lb-table .lb-row:last-child .lb-score { border-bottom: none; }
          .lb-table .lb-row.lb-row-mine { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; position: relative; }
          .lb-table .lb-row.lb-row-mine::before { content: ''; position: absolute; left: -12px; right: -12px; top: 0; bottom: 0; background: #FFF3CD; z-index: 0; pointer-events: none; }
          .lb-table .lb-row.lb-row-mine .lb-rank, .lb-table .lb-row.lb-row-mine .lb-name, .lb-table .lb-row.lb-row-mine .lb-tag, .lb-table .lb-row.lb-row-mine .lb-score { position: relative; z-index: 1; }
        `}</style>
        <div className="lb-table">
          <div className="lb-col-header">
            <span>#</span>
            <span>Name</span>
            <span>Tag</span>
            <span>{scoreHeaderLabel(scoreUnit)}</span>
          </div>
          {visible.map((entry, i) => (
            <div key={i} className={`lb-row${isCurrentUser(entry.name) ? ' lb-row-mine' : ''}`}>
              <span className="lb-rank">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}</span>
              <span className="lb-name">{entry.name}</span>
              <span className="lb-tag"><span style={{ background: entry.tagColor ?? '#888', color: '#111' }}>{entry.tag ?? '—'}</span></span>
              <span className="lb-score">{formatScoreDisplay(entry.score, scoreUnit)}</span>
            </div>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <style>{`
        .lb-card {
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 6px 6px 0 #111;
          overflow: hidden;
        }
        .lb-header-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 20px;
          background: #111;
          color: #fff;
        }
        .lb-title {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
        }
        .lb-col-header {
          display: flex;
          align-items: center;
          padding: 8px 16px;
          background: #f5f0e8;
          border-bottom: 2px solid #111;
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.7rem;
          letter-spacing: 1px;
          text-transform: uppercase;
          color: #555;
          gap: 8px;
        }
        .lb-row {
          display: flex;
          align-items: center;
          padding: 10px 16px;
          border-bottom: 2px solid #eee;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          gap: 8px;
        }
        .lb-row:last-child { border-bottom: none; }
        .lb-row.gold { background: #FFF9E6; }
        .lb-row.lb-row-mine { background: #FFF3CD; }
        .lb-rank  { font-family: 'Archivo Black', sans-serif; width: 28px; flex-shrink: 0; font-size: 0.95rem; }
        .lb-name  { flex: 1; color: #111; font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lb-tag   { flex-shrink: 0; font-family: 'Archivo Black', sans-serif; font-size: 0.6rem; text-transform: uppercase; letter-spacing: 1px; padding: 3px 8px; border-radius: 999px; border: 2px solid #111; white-space: nowrap; }
        .lb-score { font-family: 'Archivo Black', sans-serif; color: #111; flex-shrink: 0; font-size: 0.9rem; white-space: nowrap; }
        .lb-share-btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.78rem;
          padding: 6px 14px;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          background: #fff;
          color: #111;
          box-shadow: 3px 3px 0 #111;
          transition: transform 0.15s, box-shadow 0.15s;
        }
        .lb-share-btn:hover { transform: translateY(-2px); box-shadow: 5px 5px 0 #111; }
        .lb-feedback {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          font-weight: 600;
          color: #6BCB77;
          text-align: center;
          padding: 8px 0 4px;
        }
        .lb-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
        .lb-modal {
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 8px 8px 0 #111;
          padding: 24px;
          max-width: 400px;
          font-family: 'DM Sans', sans-serif;
        }
        .lb-modal-title {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1.2rem;
          margin-bottom: 12px;
        }
        .lb-modal-text {
          color: #555;
          margin-bottom: 20px;
        }
        .lb-modal-actions {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
        }
      `}</style>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="lb-card">
          {/* Header */}
          <div className="lb-header-row">
            <span className="lb-title">🏆 Leaderboard</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              {onClear && (
                <button className="lb-share-btn" onClick={() => setShowConfirm(true)} style={{ background: '#FF6B6B', color: '#fff' }}>
                  Clear 🗑️
                </button>
              )}
              <button className="lb-share-btn" onClick={handleShare}>Share 📋</button>
            </div>
          </div>

          {/* Column headers */}
          <div className="lb-col-header">
            <span style={{ width: '28px', flexShrink: 0 }}>#</span>
            <span style={{ flex: 1 }}>Name</span>
            <span style={{ marginRight: '8px' }}>Tag</span>
            <span>{scoreHeaderLabel(scoreUnit)}</span>
          </div>

          {/* Rows */}
          {visible.map((entry, i) => (
            <div key={i} className={`lb-row ${i === 0 ? 'gold' : ''}${isCurrentUser(entry.name) ? ' lb-row-mine' : ''}`}>
              <span className="lb-rank">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
              </span>
              <span className="lb-name">{entry.name}</span>
              <span className="lb-tag" style={{ background: entry.tagColor ?? '#888', color: '#111' }}>
                {entry.tag ?? '—'}
              </span>
              <span className="lb-score">{formatScoreDisplay(entry.score, scoreUnit)}</span>
            </div>
          ))}
        </div>

        {shareMsg && <p className="lb-feedback">{shareMsg}</p>}

        {showConfirm && (
          <div className="lb-modal-overlay" onClick={() => setShowConfirm(false)}>
            <div className="lb-modal" onClick={e => e.stopPropagation()}>
              <div className="lb-modal-title">Clear Leaderboard?</div>
              <div className="lb-modal-text">This will permanently delete all entries. This cannot be undone.</div>
              <div className="lb-modal-actions">
                <button className="lb-share-btn" onClick={() => setShowConfirm(false)}>Cancel</button>
                <button className="lb-share-btn" onClick={handleClear} style={{ background: '#FF6B6B', color: '#fff' }}>Clear</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}