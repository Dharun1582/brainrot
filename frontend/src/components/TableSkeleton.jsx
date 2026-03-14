/**
 * Skeleton loader that matches table layout. columns: 3 for personal best, 4 for leaderboard.
 */
export default function TableSkeleton({ columns = 3, rows = 3 }) {
  return (
    <>
      <style>{`
        .table-skeleton { display: grid; gap: 0 10px; min-width: 0; padding: 0 12px; }
        .table-skeleton.cols-3 { grid-template-columns: minmax(28px, auto) minmax(0, 1fr) minmax(56px, auto); }
        .table-skeleton.cols-4 { grid-template-columns: minmax(28px, auto) minmax(0, 1fr) minmax(64px, auto) minmax(48px, auto); }
        .table-skeleton .sk-header { display: contents; }
        .table-skeleton .sk-header span { padding: 8px 0; border-bottom: 2px solid #e0e0e0; background: #f0f0f0; min-width: 0; border-radius: 4px; min-height: 10px; }
        .table-skeleton .sk-row { display: contents; }
        .table-skeleton .sk-cell { padding: 10px 0; border-bottom: 2px solid #eee; min-width: 0; }
        .table-skeleton .sk-shimmer { background: linear-gradient(90deg, #e8e8e8 25%, #f0f0f0 50%, #e8e8e8 75%); background-size: 200% 100%; animation: table-skeleton-shimmer 1.4s ease-in-out infinite; border-radius: 4px; height: 14px; }
        .table-skeleton .sk-shimmer.short { max-width: 28px; }
        .table-skeleton .sk-shimmer.medium { max-width: 56px; }
        .table-skeleton .sk-shimmer.wide { width: 70%; }
        @keyframes table-skeleton-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
      <div className={`table-skeleton cols-${columns}`}>
        <div className="sk-header">
          {Array.from({ length: columns }).map((_, i) => (
            <span key={`h-${i}`} aria-hidden>{'\u00A0'}</span>
          ))}
        </div>
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="sk-row">
            {Array.from({ length: columns }).map((_, colIdx) => (
              <div key={`${rowIdx}-${colIdx}`} className="sk-cell">
                <div
                  className={`sk-shimmer ${colIdx === 0 ? 'short' : colIdx === columns - 1 ? 'medium' : 'wide'}`}
                  style={colIdx === 0 ? { maxWidth: 24 } : {}}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}
