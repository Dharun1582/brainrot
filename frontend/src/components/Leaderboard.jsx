import { useRef, useState } from 'react'

export default function Leaderboard({ entries = [], scoreUnit = '%', onClear }) {
  const [shareMsg, setShareMsg] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)
  const MAX = 10
  const visible = entries.slice(0, MAX)

  function handleClear() {
    onClear?.()
    setShowConfirm(false)
    setShareMsg('Leaderboard cleared!')
    setTimeout(() => setShareMsg(''), 2000)
  }

  async function copyCanvasToClipboard(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async blob => {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          resolve()
        } catch (e) { reject(e) }
      })
    })
  }

  async function handleShare() {
    try {
      const padding = 24
      const rowHeight = 44
      const headerHeight = 48
      const colHeaderHeight = 36
      const width = 520

      const offscreen = document.createElement('canvas')
      offscreen.width = width
      offscreen.height = headerHeight + colHeaderHeight + visible.length * rowHeight + padding
      const ctx = offscreen.getContext('2d')

      // Background
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, offscreen.width, offscreen.height)

      // Header bar
      ctx.fillStyle = '#111111'
      ctx.fillRect(0, 0, width, headerHeight)
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 18px Arial'
      ctx.textAlign = 'left'
      ctx.fillText('🏆 Leaderboard', 20, 31)

      // Column header bar
      ctx.fillStyle = '#f5f0e8'
      ctx.fillRect(0, headerHeight, width, colHeaderHeight)
      ctx.fillStyle = '#555555'
      ctx.font = 'bold 11px Arial'
      ctx.textAlign = 'left'
      const colY = headerHeight + 23
      ctx.fillText('#', 20, colY)
      ctx.fillText('NAME', 60, colY)
      ctx.fillText('TAG', 290, colY)
      ctx.fillText('SCORE', 430, colY)

      // Separator
      ctx.strokeStyle = '#111111'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, headerHeight + colHeaderHeight)
      ctx.lineTo(width, headerHeight + colHeaderHeight)
      ctx.stroke()

      // Rows
      visible.forEach((entry, i) => {
        const rowY = headerHeight + colHeaderHeight + i * rowHeight
        ctx.fillStyle = i === 0 ? '#FFF9E6' : '#ffffff'
        ctx.fillRect(0, rowY, width, rowHeight)

        ctx.strokeStyle = '#eeeeee'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(0, rowY + rowHeight)
        ctx.lineTo(width, rowY + rowHeight)
        ctx.stroke()

        const textY = rowY + rowHeight / 2 + 6

        // Rank
        const rank = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`
        ctx.fillStyle = '#111'
        ctx.font = 'bold 15px Arial'
        ctx.textAlign = 'left'
        ctx.fillText(rank, 20, textY)

        // Name
        ctx.font = '14px Arial'
        ctx.fillText(entry.name, 60, textY)

        // Tag pill
        const tagX = 280
        const tagW = 90
        const tagH = 22
        const tagPillY = rowY + (rowHeight - tagH) / 2
        ctx.fillStyle = entry.tagColor || '#eee'
        ctx.beginPath()
        ctx.roundRect(tagX, tagPillY, tagW, tagH, 999)
        ctx.fill()
        ctx.strokeStyle = '#111'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = '#111'
        ctx.font = 'bold 10px Arial'
        ctx.textAlign = 'center'
        ctx.fillText(entry.tag.toUpperCase(), tagX + tagW / 2, tagPillY + 15)

        // Score
        ctx.fillStyle = '#111'
        ctx.font = 'bold 14px Arial'
        ctx.textAlign = 'left'
        ctx.fillText(`${entry.score}${scoreUnit}`, 430, textY)
      })

      await copyCanvasToClipboard(offscreen)
      setShareMsg('Leaderboard image copied!')
    } catch {
      setShareMsg('Copy failed — try a different browser.')
    }
  }

  if (visible.length === 0) return null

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
        .lb-rank  { font-family: 'Archivo Black', sans-serif; width: 28px; flex-shrink: 0; font-size: 0.95rem; }
        .lb-name  { flex: 1; color: #111; font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lb-tag   { flex-shrink: 0; font-family: 'Archivo Black', sans-serif; font-size: 0.6rem; text-transform: uppercase; letter-spacing: 1px; padding: 3px 8px; border-radius: 999px; border: 2px solid #111; white-space: nowrap; }
        .lb-score { font-family: 'Archivo Black', sans-serif; color: #111; flex-shrink: 0; font-size: 0.9rem; }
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
            <span>Score</span>
          </div>

          {/* Rows */}
          {visible.map((entry, i) => (
            <div key={i} className={`lb-row ${i === 0 ? 'gold' : ''}`}>
              <span className="lb-rank">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
              </span>
              <span className="lb-name">{entry.name}</span>
              <span className="lb-tag" style={{ background: entry.tagColor, color: '#111' }}>
                {entry.tag}
              </span>
              <span className="lb-score">{entry.score}{scoreUnit}</span>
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