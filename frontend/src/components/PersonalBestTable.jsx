/** Seconds to h:mm:ss (e.g. 90 -> "0:01:30"). */
function formatSecondsAsTime(seconds) {
  const n = Math.max(0, Math.floor(Number(seconds)))
  const h = Math.floor(n / 3600)
  const m = Math.floor((n % 3600) / 60)
  const s = n % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Value for display. Reaction-time 10000 -> ">9999". Do-not (s) -> h:mm:ss. */
function formatScoreDisplay(score, scoreUnit) {
  if (scoreUnit === 'ms' && score === 10000) return '>9999'
  if (scoreUnit === 's') return formatSecondsAsTime(score)
  return String(score)
}

function scoreUnitLabel(scoreUnit) {
  if (scoreUnit === 'ms') return 'ms'
  if (scoreUnit === 's') return 'H:M:S'
  if (scoreUnit === '%' || scoreUnit === 'percent') return '%'
  if (scoreUnit === 'wpm') return 'wpm'
  return 'pts'
}

/**
 * Shows the single "Personal Best" when the user has one. Renders nothing when no entry.
 * Layout: line 1 = "Personal Best", line 2 = tag pill, line 3 = score (big) + unit (small).
 * entry: { score, tag, tagColor, achievedAt? } | null
 */
export default function PersonalBestTable({ entry = null, scoreUnit = '', embedded = false, loading = false }) {
  if (!entry && !loading) return null
  if (!entry) return null

  const scoreDisplay = formatScoreDisplay(entry.score, scoreUnit)
  const unitLabel = scoreUnitLabel(scoreUnit)
  const tag = entry?.tag
  const tagColor = entry?.tagColor ?? '#888'

  const content = (
    <>
      <style>{`
        .pb-card { background: transparent; overflow: hidden; }
        .pb-line1 { font-family: 'Archivo Black', sans-serif; font-size: 0.9rem; letter-spacing: 1px; text-transform: uppercase; color: #333; padding: 16px 20px 6px; display: flex; align-items: center; justify-content: flex-end; gap: 8px; text-align: right; }
        .pb-line1 .pb-trophy { font-size: 1.1rem; }
        .pb-line2 { padding: 8px 20px; min-height: 32px; display: flex; align-items: center; justify-content: flex-end; }
        .pb-tag { font-family: 'Archivo Black', sans-serif; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1px; padding: 5px 12px; border-radius: 999px; border: 2px solid #111; display: inline-block; }
        .pb-line3 { padding: 6px 20px 18px; display: flex; align-items: baseline; justify-content: flex-end; gap: 8px; flex-wrap: wrap; text-align: right; }
        .pb-score { font-family: 'Archivo Black', sans-serif; font-size: clamp(2rem, 5vw, 2.85rem); color: #111; line-height: 1; letter-spacing: -0.5px; }
        .pb-unit { font-family: 'DM Sans', sans-serif; font-size: 0.85rem; color: #666; }
        @media (min-width: 1024px) {
          .pb-line1 { font-size: 1.05rem; padding: 22px 28px 10px; gap: 10px; }
          .pb-line1 .pb-trophy { font-size: 1.35rem; }
          .pb-line2 { padding: 12px 28px; min-height: 40px; }
          .pb-tag { font-size: 0.8rem; padding: 6px 14px; border-width: 2px; }
          .pb-line3 { padding: 10px 28px 24px; gap: 10px; }
          .pb-score { font-size: clamp(2.5rem, 5.5vw, 3.5rem); }
          .pb-unit { font-size: 1rem; }
        }
      `}</style>
      <div className="pb-line1"><span className="pb-trophy" aria-hidden>🏆</span> Personal Best</div>
      <div className="pb-line2">
        {tag && <span className="pb-tag" style={{ background: tagColor, color: '#111' }}>{tag}</span>}
      </div>
      <div className="pb-line3">
        <span className="pb-score">{scoreDisplay}</span>
        {unitLabel && <span className="pb-unit">{unitLabel}</span>}
      </div>
    </>
  )

  if (embedded) return content

  return (
    <div className="pb-card">
      {content}
    </div>
  )
}
