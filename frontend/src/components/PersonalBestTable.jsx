import TableSkeleton from './TableSkeleton'

/** Unit in header only; rows show value only. Points -> "pts". */
function scoreHeaderLabel(scoreUnit) {
  if (scoreUnit === 'ms') return 'Score (ms)'
  if (scoreUnit === 's') return 'Time (h:m:s)'
  if (scoreUnit === '%' || scoreUnit === 'percent') return 'Score (%)'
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

/**
 * Table showing "Your personal best" (top 3) for a game. No name column, no Clear.
 * entries: [{ rank, score, tag, tagColor }], scoreUnit e.g. '%', 'ms', 'pts'
 * embedded: if false, wraps in a card with title "Your personal best" (same style as Leaderboard card).
 */
export default function PersonalBestTable({ entries = [], scoreUnit = '', embedded = false, loading = false }) {
  const visible = entries.slice(0, 3)

  const table = (
    <>
      <style>{`
        .pb-table { display: grid; grid-template-columns: minmax(28px, auto) minmax(0, 1fr) minmax(56px, auto); gap: 0 10px; min-width: 0; padding: 0 12px; }
        .pb-col-header { display: contents; }
        .pb-col-header span { padding: 8px 0; border-bottom: 2px solid #111; font-family: 'Archivo Black', sans-serif; font-size: 0.7rem; letter-spacing: 1px; text-transform: uppercase; color: #555; min-width: 0; }
        .pb-col-header span:nth-child(1) { text-align: left; }
        .pb-col-header span:nth-child(2) { text-align: left; }
        .pb-col-header span:nth-child(3) { text-align: right; }
        .pb-row { display: contents; }
        .pb-row .pb-rank { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'Archivo Black', sans-serif; font-size: 0.95rem; text-align: left; min-width: 0; }
        .pb-row .pb-tag { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'Archivo Black', sans-serif; font-size: 0.6rem; text-transform: uppercase; letter-spacing: 1px; min-width: 0; display: flex; align-items: center; word-break: break-word; overflow-wrap: break-word; }
        .pb-row .pb-tag span { display: inline-block; padding: 3px 8px; border-radius: 999px; border: 2px solid #111; max-width: 100%; word-break: break-word; overflow-wrap: break-word; }
        .pb-row .pb-score { padding: 10px 0; border-bottom: 2px solid #eee; font-family: 'Archivo Black', sans-serif; font-size: 0.9rem; color: #111; white-space: nowrap; text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
        .pb-row:last-child .pb-rank, .pb-row:last-child .pb-tag, .pb-row:last-child .pb-score { border-bottom: none; }
        .pb-card { background: #fff; border: 3px solid #111; border-radius: 16px; box-shadow: 6px 6px 0 #111; overflow: hidden; }
        .pb-header { padding: 14px 20px; background: #111; color: #fff; font-family: 'Archivo Black', sans-serif; font-size: 1rem; }
      `}</style>
      <div className="pb-table">
        <div className="pb-col-header">
          <span>#</span>
          <span>Tag</span>
          <span>{scoreHeaderLabel(scoreUnit)}</span>
        </div>
        {visible.map((entry, i) => (
          <div key={entry.rank ?? i} className="pb-row">
            <span className="pb-rank">{entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`}</span>
            <span className="pb-tag"><span style={{ background: entry.tagColor ?? '#888', color: '#111' }}>{entry.tag ?? '—'}</span></span>
            <span className="pb-score">{formatScoreDisplay(entry.score, scoreUnit)}</span>
          </div>
        ))}
      </div>
    </>
  )

  if (embedded) {
    if (visible.length === 0 && !loading) return null
    return table
  }

  // Card layout (same column as old Leaderboard)
  return (
    <div className="pb-card">
      <div className="pb-header">🏆 Your personal best</div>
      {loading ? (
        <TableSkeleton columns={3} rows={3} />
      ) : visible.length === 0 ? (
        <div style={{ padding: '16px', fontFamily: "'DM Sans', sans-serif", color: '#666' }}>No scores yet. Play to save your top 3!</div>
      ) : (
        table
      )}
    </div>
  )
}
