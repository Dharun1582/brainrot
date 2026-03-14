import { useRef, useState, useEffect } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import Leaderboard from '../components/Leaderboard'
import { useLeaderboard } from '../hooks/useLeaderboard'

const MIN_RADIUS = 80
const MAX_LEADERBOARD = 10
const CANVAS_SIZE = 600
const CX = CANVAS_SIZE / 2
const CY = CANVAS_SIZE / 2

const messages = {
  perfect: ["ARE YOU EVEN HUMAN?!", "WITCHCRAFT.", "TOO PERFECT. SUSPICIOUS."],
  great: ["Not bad, nerd.", "Your brain is round.", "Geometrically gifted."],
  decent: ["Meh. Could be rounder.", "A circle tried its best.", "Almost. Not quite."],
  bad: ["That's... a shape.", "Your geometry teacher is crying.", "Bold of you to call that a circle."],
  terrible: ["WHAT IS THAT.", "A circle? Really?", "My eyes. MY EYES."],
}

function getVerdict(s) {
  if (s >= 95) return messages.perfect
  if (s >= 80) return messages.great
  if (s >= 60) return messages.decent
  if (s >= 40) return messages.bad
  return messages.terrible
}

function getTag(s) {
  if (s >= 95) return 'perfect'
  if (s >= 80) return 'great'
  if (s >= 60) return 'decent'
  if (s >= 40) return 'bad'
  return 'terrible'
}

function getTagColor(tag) {
  return tag === 'perfect' ? '#FFD93D'
    : tag === 'great' ? '#6BCB77'
      : tag === 'decent' ? '#74C0FC'
        : tag === 'bad' ? '#FFA94D'
          : '#FF6B6B'
}

function scoreCircle(points) {
  if (points.length < 10) return 0

  // ── 1. Radius consistency ──
  const radii = points.map(p => Math.sqrt((p.x - CX) ** 2 + (p.y - CY) ** 2))
  const avgR = radii.reduce((s, r) => s + r, 0) / radii.length
  const radiusVariance = radii.reduce((s, r) => s + Math.abs(r - avgR), 0) / radii.length
  const radiusScore = Math.max(0, 100 - (radiusVariance / avgR) * 150)

  // ── 2. Aspect ratio ──
  const minX = Math.min(...points.map(p => p.x))
  const maxX = Math.max(...points.map(p => p.x))
  const minY = Math.min(...points.map(p => p.y))
  const maxY = Math.max(...points.map(p => p.y))
  const width = maxX - minX
  const height = maxY - minY
  const aspectRatio = Math.min(width, height) / Math.max(width, height)
  const aspectScore = aspectRatio * 100

  // ── 3. Centre alignment ──
  const drawnCX = (minX + maxX) / 2
  const drawnCY = (minY + maxY) / 2
  const centerOffsetX = Math.abs(drawnCX - CX) / avgR
  const centerOffsetY = Math.abs(drawnCY - CY) / avgR
  const centerOffset = (centerOffsetX + centerOffsetY) / 2
  const centerScore = Math.max(0, 100 - centerOffset * 120)

  // ── 4. Circularity (4π × area / perimeter²) ──
  // Area via shoelace formula
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    area += points[i].x * points[j].y
    area -= points[j].x * points[i].y
  }
  area = Math.abs(area) / 2

  // Perimeter
  let perimeter = 0
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    const dx = points[j].x - points[i].x
    const dy = points[j].y - points[i].y
    perimeter += Math.sqrt(dx * dx + dy * dy)
  }

  const circularity = (4 * Math.PI * area) / (perimeter * perimeter)
  // circularity: ~1.0 = circle, ~0.785 = square, lower = worse
  // Map to 0-100, penalize hard below 0.85
  const circularityScore = Math.max(0, Math.min(100, (circularity - 0.5) / 0.5 * 100))

  // ── Weighted final score ──
  const final = (radiusScore * 0.35) + (aspectScore * 0.2) + (centerScore * 0.15) + (circularityScore * 0.3)
  return Math.round(Math.max(0, Math.min(100, final)))
}

function coversCenter(points) {
  const buckets = new Set()

  for (let i = 0; i < points.length; i++) {
    const p = points[i]

    // Interpolate between this point and the next to fill gaps
    if (i < points.length - 1) {
      const next = points[i + 1]
      const steps = 10
      for (let t = 0; t <= steps; t++) {
        const ix = p.x + (next.x - p.x) * (t / steps)
        const iy = p.y + (next.y - p.y) * (t / steps)
        const angle = Math.atan2(iy - CY, ix - CX)
        const deg = ((angle * 180 / Math.PI) + 360) % 360
        buckets.add(Math.floor(deg / 10))
      }
    } else {
      const angle = Math.atan2(p.y - CY, p.x - CX)
      const deg = ((angle * 180 / Math.PI) + 360) % 360
      buckets.add(Math.floor(deg / 10))
    }
  }

  return buckets.size >= 34
}

// Checks that the end point is close enough to the start point
// meaning the circle is actually closed
function hasClosedLoop(points) {
  if (points.length < 10) return false
  const first = points[0]
  const last = points[points.length - 1]
  const dist = Math.sqrt((last.x - first.x) ** 2 + (last.y - first.y) ** 2)
  return dist < 40 // end must be within 40px of start
}

function getAngle(px, py) {
  return Math.atan2(py - CY, px - CX)
}

function angleDiff(a, b) {
  let diff = b - a
  while (diff > Math.PI) diff -= 2 * Math.PI
  while (diff < -Math.PI) diff += 2 * Math.PI
  return diff
}

export default function DrawPerfectCircle() {
  const canvasRef = useRef(null)
  const [drawing, setDrawing] = useState(false)
  const [points, setPoints] = useState([])
  const [score, setScore] = useState(null)
  const [message, setMessage] = useState('')
  const [shareMsg, setShareMsg] = useState('')
  const [nameInput, setNameInput] = useState('')
  const { leaderboard, addEntry, clearLeaderboard } = useLeaderboard('drawcircle_leaderboard', MAX_LEADERBOARD)
  const [everDrawn, setEverDrawn] = useState(false)

  const startAngleRef = useRef(null)
  const totalRotationRef = useRef(0)
  const lastAngleRef = useRef(null)
  const forcedEndRef = useRef(false)
  const pointsRef = useRef([])

  useEffect(() => {
    const stored = localStorage.getItem('brainrotter_username')
    if (stored) {
      setNameInput(stored)
    }
  }, [])

  function drawCanvas(pts) {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    // Faint min-radius guide
    ctx.beginPath()
    ctx.arc(CX, CY, MIN_RADIUS, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(0,0,0,0.07)'
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 4])
    ctx.stroke()
    ctx.setLineDash([])

    // Centre dot
    ctx.beginPath()
    ctx.arc(CX, CY, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#FF6B6B'
    ctx.fill()

    // Stroke
    if (pts.length > 1) {
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      pts.forEach(p => ctx.lineTo(p.x, p.y))
      ctx.strokeStyle = '#111'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
  }

  useEffect(() => { drawCanvas([]) }, [])
  useEffect(() => { drawCanvas(points) }, [points])

  function getPos(e) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = CANVAS_SIZE / rect.width
    const scaleY = CANVAS_SIZE / rect.height
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    }
  }

  function handleStart(e) {
    e.preventDefault()
    setScore(null)
    setShareMsg('')
    setMessage('')
    forcedEndRef.current = false
    const pos = getPos(e)
    startAngleRef.current = getAngle(pos.x, pos.y)
    lastAngleRef.current = startAngleRef.current
    totalRotationRef.current = 0
    pointsRef.current = [pos]
    setPoints([pos])
    setDrawing(true)
  }

  function handleMove(e) {
    e.preventDefault()
    if (!drawing || forcedEndRef.current) return
    const pos = getPos(e)
    const currentAngle = getAngle(pos.x, pos.y)
    const diff = angleDiff(lastAngleRef.current, currentAngle)
    totalRotationRef.current += diff
    lastAngleRef.current = currentAngle

    if (Math.abs(totalRotationRef.current) > (360 * Math.PI / 180)) {
      const angleToStart = Math.abs(angleDiff(currentAngle, startAngleRef.current))
      if (angleToStart < (10 * Math.PI / 180)) {
        forcedEndRef.current = true
        setDrawing(false)
        const updated = [...pointsRef.current, pos]
        pointsRef.current = updated
        setPoints(updated)
        finishDrawing(updated)
        return
      }
    }

    pointsRef.current = [...pointsRef.current, pos]
    setPoints(prev => [...prev, pos])
  }

  function handleEnd(e) {
    e.preventDefault()
    if (!drawing || forcedEndRef.current) return
    setDrawing(false)
    finishDrawing(pointsRef.current)
  }

  function finishDrawing(pts) {
    setEverDrawn(true)

    if (pts.length < 10) {
      drawCanvas([])
      setPoints([])
      setScore(-1)
      setMessage('Draw something first!')
      return
    }

    const avgR = pts.reduce((s, p) =>
      s + Math.sqrt((p.x - CX) ** 2 + (p.y - CY) ** 2), 0) / pts.length

    if (avgR < MIN_RADIUS) {
      drawCanvas([])
      setPoints([])
      setScore(-1)
      setMessage('Draw a bigger circle!')
      return
    }

    if (!coversCenter(pts)) {
      drawCanvas([])
      setPoints([])
      setScore(-1)
      setMessage('Go all the way around the centre!')
      return
    }

    if (!hasClosedLoop(pts)) {
      drawCanvas([])
      setPoints([])
      setScore(-1)
      setMessage('Close your circle — connect start to end!')
      return
    }

    const s = scoreCircle(pts)
    const pool = getVerdict(s)
    const msg = pool[Math.floor(Math.random() * pool.length)]
    setScore(s)
    setMessage(msg)

    const finalName = nameInput.trim() === '' ? 'anonymous_user' : nameInput.trim()
    addEntry({ name: finalName, score: s, tag: getTag(s), tagColor: getTagColor(getTag(s)) })
  }

  function handleReset() {
    drawCanvas([])
    setPoints([])
    pointsRef.current = []
    setScore(null)
    setMessage('')
    setShareMsg('')
    forcedEndRef.current = false
  }

  async function handleShare() {
    try {
      const sourceCanvas = canvasRef.current
      const padding = 24
      const extraHeight = 120

      const offscreen = document.createElement('canvas')
      offscreen.width = sourceCanvas.width + padding * 2
      offscreen.height = sourceCanvas.height + extraHeight + padding * 2
      const ctx = offscreen.getContext('2d')

      // Background
      ctx.fillStyle = '#f5f0e8'
      ctx.fillRect(0, 0, offscreen.width, offscreen.height)

      // Draw the circle canvas
      ctx.drawImage(sourceCanvas, padding, padding)

      // Score
      ctx.fillStyle = '#111'
      ctx.font = 'bold 64px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(`${score}%`, offscreen.width / 2, sourceCanvas.height + padding + 72)

      // Message
      ctx.fillStyle = '#FF6B6B'
      ctx.font = 'bold 20px Arial'
      ctx.fillText(message.toUpperCase(), offscreen.width / 2, sourceCanvas.height + padding + 104)

      await copyCanvasToClipboard(offscreen)
      setShareMsg('Copied to clipboard!')
    } catch {
      setShareMsg('Copy failed — try a different browser.')
    }
  }

  async function copyCanvasToClipboard(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async blob => {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          resolve()
        } catch (e) {
          reject(e)
        }
      })
    })
  }

  return (
    <>
      <style>{`
        .game-layout {
          display: flex;
          flex-direction: column;
          gap: 24px;
          width: 100%;
        }

        @media (min-width: 960px) {
          .game-layout {
            flex-direction: row;
            align-items: flex-start;
          }
          .col-draw  { flex: 0 0 40%; width: 40%; }
          .col-score { flex: 0 0 20%; width: 20%; }
          .col-lb    { flex: 0 0 40%; width: 40%; }
        }

        /* Draw column — fixed white card */
        .col-draw {
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 6px 6px 0 #111;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          box-sizing: border-box;
        }

        /* Score + LB columns — no card styling */
        .col-score {
          display: flex;
          flex-direction: column;
          gap: 16px;
          box-sizing: border-box;
          padding: 4px 0;
        }

        .col-lb {
          display: flex;
          flex-direction: column;
          gap: 16px;
          box-sizing: border-box;
          padding: 4px 0;
        }

        /* Canvas stays square and never changes size */
        .canvas-wrapper {
          width: 100%;
          aspect-ratio: 1 / 1;
          border: 3px solid #111;
          border-radius: 12px;
          overflow: hidden;
          background: #fff;
          touch-action: none;
          cursor: crosshair;
          display: block;
          flex-shrink: 0;
        }

        canvas {
          width: 100% !important;
          height: 100% !important;
          display: block;
          outline: none;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
        }

.name-input {
  font-family: 'DM Sans', sans-serif;
  font-size: 0.85rem;
  padding: 7px 14px;
  border: 3px solid #111;
  border-radius: 999px;
  background: #f5f0e8;
  box-shadow: 3px 3px 0 #111;
  outline: none;
  width: 100%;
  text-align: center;
  color: #111;
  box-sizing: border-box;
}

        .name-input:focus { box-shadow: 5px 5px 0 #111; }

        .btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.95rem;
          padding: 11px 20px;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
          box-shadow: 4px 4px 0 #111;
          width: 100%;
          text-align: center;
        }

        .btn:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .btn-yellow { background: #FFD93D; color: #111; }
        .btn-dark   { background: #111;    color: #fff; }
        .btn-white  { background: #fff;    color: #111; }

        /* Score display */
        .score-number {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(3rem, 6vw, 5rem);
          color: #111;
          line-height: 1;
          text-align: center;
        }

        .score-message {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.85rem;
          color: #FF6B6B;
          text-transform: uppercase;
          letter-spacing: 1px;
          text-align: center;
        }

        .score-error {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          color: #FF6B6B;
          text-transform: uppercase;
          letter-spacing: 1px;
          text-align: center;
        }

        /* Leaderboard */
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
          letter-spacing: -0.5px;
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
        .lb-row.gold   { background: #FFF9E6; }

        .lb-rank  { font-family: 'Archivo Black', sans-serif; width: 28px; flex-shrink: 0; font-size: 0.95rem; }
        .lb-name  { flex: 1; color: #111; font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .lb-tag   { flex-shrink: 0; font-family: 'Archivo Black', sans-serif; font-size: 0.6rem; text-transform: uppercase; letter-spacing: 1px; padding: 3px 8px; border-radius: 999px; border: 2px solid #111; white-space: nowrap; }
        .lb-score { font-family: 'Archivo Black', sans-serif; color: #111; flex-shrink: 0; font-size: 0.9rem; }

        .score-block { animation: popIn 0.35s cubic-bezier(.34,1.56,.64,1); }

        @keyframes popIn {
          from { transform: scale(0.75); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }

        .feedback-text {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          font-weight: 600;
          text-align: center;
        }
      `}</style>

      <Header
        title="Draw Perfect Circle"
        description="Draw a circle around the centre point. Get judged."
        showBack
      />

      <div className="page-layout">
        <div className="game-layout">

          {/* ── Column 1: Draw (always fixed size) ── */}
          <div className="col-draw">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '0.8rem', color: '#555', whiteSpace: 'nowrap', flexShrink: 0 }}>
                Your name
              </label>
              <input
                className="name-input"
                type="text"
                value={nameInput}
                onChange={e => setNameInput(e.target.value)}
                onBlur={() => { if (nameInput.trim() === '') setNameInput('anonymous_user') }}
                maxLength={20}
                placeholder="anonymous_user"
              />
            </div>

            <div className="canvas-wrapper">
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                onMouseDown={handleStart}
                onMouseMove={handleMove}
                onMouseUp={handleEnd}
                onMouseLeave={handleEnd}
                onTouchStart={handleStart}
                onTouchMove={handleMove}
                onTouchEnd={handleEnd}
              />
            </div>
          </div>

          {/* ── Column 2: Score ── */}
          {everDrawn && (
            <div className="col-score">
              {score === -1 ? (
                <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="score-error">{message}</div>
                  <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                </div>
              ) : score !== null ? (
                <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="score-number">{score}%</div>
                  <div className="score-message">{message}</div>
                  <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                  <button className="btn btn-dark" onClick={handleShare}>Share</button>
                  {shareMsg && <p className="feedback-text" style={{ color: '#6BCB77' }}>{shareMsg}</p>}
                </div>
              ) : null}
            </div>
          )}

        {leaderboard.length > 0 && (
          <div className="col-lb">
            <Leaderboard entries={leaderboard} scoreUnit="%" onClear={clearLeaderboard} />
          </div>
        )}

        </div>

        <Footer />
      </div>
    </>
  )
}