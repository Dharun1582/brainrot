import { useState, useRef, useEffect } from 'react'
import PersonalBestTable from '../components/PersonalBestTable'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { usePersonalBest } from '../hooks/usePersonalBest'
import { useScoreSync } from '../hooks/useScoreSync'
import { useAuth } from '../context/AuthContext'
import { fetchTagForScore } from '../api/games'
import { shareWithLink } from '../lib/shareScore'

const GRID = 20
const INIT_SPEED = 150  // ms per tick
const MIN_SPEED  = 70
const SPEED_STEP = 10  // ms faster every 5 food

// ── Audio (Web Audio API, no external files) ───────────────────────────────
let _audioCtx = null
function getAudioCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (_audioCtx.state === 'suspended') _audioCtx.resume()
  return _audioCtx
}

function playEat() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(520, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1040, ctx.currentTime + 0.08)
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.12)
  } catch { /* audio not supported */ }
}

function playDeath() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(380, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.45)
    gain.gain.setValueAtTime(0.22, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.45)
  } catch { /* audio not supported */ }
}

function hapticEat()  { navigator.vibrate?.(25) }
function hapticDeath() { navigator.vibrate?.([90, 40, 90]) }

const DIR_KEYS = {
  ArrowUp:    { x:  0, y: -1 },
  ArrowDown:  { x:  0, y:  1 },
  ArrowLeft:  { x: -1, y:  0 },
  ArrowRight: { x:  1, y:  0 },
  w: { x:  0, y: -1 },
  s: { x:  0, y:  1 },
  a: { x: -1, y:  0 },
  d: { x:  1, y:  0 },
}

function randomFood(snake) {
  let pos
  do {
    pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) }
  } while (snake.some(s => s.x === pos.x && s.y === pos.y))
  return pos
}

function makeInitGs() {
  const snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]
  return { snake, food: randomFood(snake), dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 }, score: 0, speed: INIT_SPEED }
}

// Custom rounded-rect path (avoids ctx.roundRect browser compat issues)
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

function drawCanvas(canvas, gs, phase) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const W    = canvas.width
  const cell = W / GRID

  // Background
  ctx.fillStyle = '#f5f0e8'
  ctx.fillRect(0, 0, W, W)

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(0,0,0,0.07)'
  ctx.lineWidth = 0.5
  for (let i = 1; i < GRID; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0);    ctx.lineTo(i * cell, W); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0,        i * cell); ctx.lineTo(W, i * cell); ctx.stroke()
  }

  // Food — red circle
  ctx.fillStyle = '#FF6B6B'
  ctx.beginPath()
  ctx.arc(gs.food.x * cell + cell / 2, gs.food.y * cell + cell / 2, cell / 2 - 2, 0, Math.PI * 2)
  ctx.fill()

  // Snake — tail to head so head renders on top
  for (let i = gs.snake.length - 1; i >= 0; i--) {
    const seg = gs.snake[i]
    const isHead = i === 0
    ctx.fillStyle = isHead ? '#111' : '#6BCB77'
    const pad = isHead ? 1.5 : 2.5
    rrect(ctx, seg.x * cell + pad, seg.y * cell + pad, cell - pad * 2, cell - pad * 2, isHead ? 5 : 4)
    ctx.fill()
  }

  // Overlays
  if (phase === 'idle') {
    ctx.fillStyle = 'rgba(245,240,232,0.75)'
    ctx.fillRect(0, 0, W, W)
    ctx.fillStyle = '#111'
    ctx.font = `bold ${Math.round(cell * 0.9)}px "Arial Black", Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('TAP TO START', W / 2, W / 2)
  }

  if (phase === 'dead') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'
    ctx.fillRect(0, 0, W, W)
    ctx.fillStyle = '#fff'
    ctx.font = `bold ${Math.round(cell * 1.2)}px "Arial Black", Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('DEAD', W / 2, W / 2)
  }
}

export default function Snake() {
  const { user, authFetch } = useAuth()
  const { submitScore } = useScoreSync({ user, authFetch })
  const { entry: pbEntry, scoreUnit: pbScoreUnit, loading: pbLoading, refresh: refreshPb } =
    usePersonalBest('snake', { user, authFetch })

  const [phase, setPhase]               = useState('idle')
  const [score, setScore]               = useState(0)
  const [resolvedVerdict, setResolvedVerdict] = useState(null)
  const [shareMsg, setShareMsg]         = useState('')
  const [canvasSize, setCanvasSize]     = useState(360)

  const canvasRef   = useRef(null)
  const colPlayRef  = useRef(null)
  const colScoreRef = useRef(null)
  const gsRef       = useRef(makeInitGs())
  const phaseRef    = useRef('idle')
  const intervalRef = useRef(null)
  const tickRef     = useRef(null)
  const startRef    = useRef(null)
  const endRef      = useRef(null)
  const touchStart  = useRef(null)

  // ── Responsive canvas size ──────────────────────────────────────────────────
  useEffect(() => {
    const update = () => {
      const el = colPlayRef.current
      if (!el) return
      const w = el.clientWidth - 48
      setCanvasSize(Math.min(400, Math.max(240, w)))
    }
    update()
    const ro = new ResizeObserver(update)
    if (colPlayRef.current) ro.observe(colPlayRef.current)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    drawCanvas(canvasRef.current, gsRef.current, phaseRef.current)
  }, [canvasSize])

  // ── Keep game-logic refs fresh every render (avoids stale closures) ─────────
  useEffect(() => {
    endRef.current = function endGame() {
      clearInterval(intervalRef.current)
      phaseRef.current = 'dead'
      setPhase('dead')
      drawCanvas(canvasRef.current, gsRef.current, 'dead')
      playDeath()
      hapticDeath()
      // Scroll so both canvas and score result are visible
      setTimeout(() => colScoreRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100)
      const finalScore = gsRef.current.score
      fetchTagForScore('snake', finalScore)
        .then(({ tag, color, msg }) => {
          setResolvedVerdict({ label: tag, color, msg: msg ?? null })
          submitScore('snake', finalScore, tag).then(() => refreshPb())
        })
        .catch(() => {
          setResolvedVerdict({ label: '—', color: '#888', msg: null })
          submitScore('snake', finalScore, '—').then(() => refreshPb())
        })
    }

    tickRef.current = function tick() {
      const gs = gsRef.current
      if (phaseRef.current !== 'playing') return

      gs.dir = gs.nextDir
      const head    = gs.snake[0]
      const newHead = { x: head.x + gs.dir.x, y: head.y + gs.dir.y }

      if (newHead.x < 0 || newHead.x >= GRID || newHead.y < 0 || newHead.y >= GRID) {
        endRef.current(); return
      }
      if (gs.snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
        endRef.current(); return
      }

      const ateFood = newHead.x === gs.food.x && newHead.y === gs.food.y
      gs.snake = [newHead, ...gs.snake]
      if (!ateFood) gs.snake.pop()

      if (ateFood) {
        playEat()
        hapticEat()
        gs.score += 1
        setScore(gs.score)
        gs.food = randomFood(gs.snake)
        if (gs.score % 5 === 0 && gs.speed > MIN_SPEED) {
          gs.speed = Math.max(MIN_SPEED, gs.speed - SPEED_STEP)
          clearInterval(intervalRef.current)
          intervalRef.current = setInterval(() => tickRef.current?.(), gs.speed)
        }
      }

      drawCanvas(canvasRef.current, gs, 'playing')
    }

    startRef.current = function startGame() {
      clearInterval(intervalRef.current)
      const gs = makeInitGs()
      gsRef.current = gs
      setScore(0)
      setResolvedVerdict(null)
      setShareMsg('')
      phaseRef.current = 'playing'
      setPhase('playing')
      drawCanvas(canvasRef.current, gs, 'playing')
      intervalRef.current = setInterval(() => tickRef.current?.(), gs.speed)
      // Scroll col-play to top so the canvas is fully visible
      setTimeout(() => colPlayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    }
  })

  // ── Keyboard controls ────────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e) {
      const newDir = DIR_KEYS[e.key]
      if (newDir) e.preventDefault()
      if (phaseRef.current === 'idle') { startRef.current(); return }
      if (phaseRef.current !== 'playing' || !newDir) return
      const cur = gsRef.current.dir
      if (newDir.x === -cur.x && newDir.y === -cur.y) return
      gsRef.current.nextDir = newDir
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ── Touch controls — document-level so swipes work anywhere on the page ─────
  useEffect(() => {
    function onTouchStart(e) {
      touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    }

    function onTouchMove(e) {
      // Block page scroll while game is running
      if (phaseRef.current === 'playing') e.preventDefault()
    }

    function onTouchEnd(e) {
      if (!touchStart.current) return
      const dx = e.changedTouches[0].clientX - touchStart.current.x
      const dy = e.changedTouches[0].clientY - touchStart.current.y
      touchStart.current = null

      // Tap anywhere = start game
      if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
        if (phaseRef.current === 'idle') startRef.current()
        return
      }
      if (phaseRef.current !== 'playing') return

      const newDir = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 })
        : (dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 })

      const cur = gsRef.current.dir
      if (newDir.x === -cur.x && newDir.y === -cur.y) return
      gsRef.current.nextDir = newDir
    }

    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove',  onTouchMove,  { passive: false })
    document.addEventListener('touchend',   onTouchEnd,   { passive: true })
    return () => {
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove',  onTouchMove)
      document.removeEventListener('touchend',   onTouchEnd)
    }
  }, []) // runs once — reads from refs so no stale closure

  useEffect(() => () => clearInterval(intervalRef.current), [])

  async function handleShare() {
    const username = (user?.userName || '').trim() || 'anonymous'
    const tag = resolvedVerdict?.label ?? '—'
    try {
      const text = `Snake | @${username} | Score: ${score} | Tag: ${tag}`
      const result = await shareWithLink({ title: 'Snake', text })
      if (result.message) setShareMsg(result.message)
    } catch {
      setShareMsg('Share failed — try a different browser.')
    }
  }

  const verdict = resolvedVerdict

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
        .game-layout {
          display: flex;
          flex-direction: column;
          gap: 24px;
          width: 100%;
        }
        @media (min-width: 960px) {
          .game-layout { flex-direction: row; align-items: flex-start; }
          .col-play  { flex: 0 0 40%; width: 40%; }
          .col-score { flex: 0 0 20%; width: 20%; }
          .col-lb    { flex: 0 0 40%; width: 40%; }
        }
        .col-play {
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 6px 6px 0 #111;
          padding: 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          box-sizing: border-box;
        }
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
        .snake-canvas {
          display: block;
          border: 3px solid #111;
          border-radius: 12px;
          box-shadow: 4px 4px 0 #111;
          touch-action: none;
          user-select: none;
        }
        .snake-score-live {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1.6rem;
          color: #111;
          line-height: 1;
          display: flex;
          align-items: baseline;
          gap: 8px;
          min-height: 1.8rem;
        }
        .snake-score-live .unit {
          font-size: 0.8rem;
          color: #888;
          text-transform: uppercase;
          letter-spacing: 1px;
          font-family: 'DM Sans', sans-serif;
          font-weight: 600;
        }
        .controls-row {
          display: flex;
          justify-content: space-between;
          width: 100%;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.72rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: #aaa;
        }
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
        .score-block { animation: popIn 0.35s cubic-bezier(.34,1.56,.64,1); }
        @keyframes popIn {
          from { transform: scale(0.75); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }
        .score-number {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(2rem, 4vw, 3rem);
          color: #111;
          line-height: 1;
          text-align: center;
        }
        .score-number span { font-size: 1rem; vertical-align: middle; }
        .score-label {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          text-align: center;
          padding: 6px 12px;
          border: 3px solid #111;
          border-radius: 999px;
          box-shadow: 3px 3px 0 #111;
          color: #111;
        }
        .score-message {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          font-weight: 600;
          color: #555;
          text-align: center;
        }
        .feedback-text {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          font-weight: 600;
          text-align: center;
          color: #6BCB77;
        }
      `}</style>

      <Header
        title="Snake"
        description="Classic snake. The rules haven't changed. Neither has your fate."
        showBack
      />

      <div className="page-layout">
        <div className="game-layout">

          {/* ── Column 1: Play ── */}
          <div className="col-play" ref={colPlayRef}>

            <div className="snake-score-live">
              {phase === 'idle'
                ? <span className="unit">press any key or tap to start</span>
                : score
              }
            </div>

            <canvas
              ref={canvasRef}
              width={canvasSize}
              height={canvasSize}
              className="snake-canvas"
            />

            <div className="controls-row">
              <span>↑ ↓ ← → · WASD</span>
              <span>swipe on mobile</span>
            </div>
          </div>

          {/* ── Column 2: Score ── */}
          <div className="col-score" ref={colScoreRef}>
            {phase === 'dead' && (
              <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="score-number">
                  {score}<span> food</span>
                </div>
                {verdict && (
                  <div className="score-label" style={{ background: verdict.color }}>
                    {verdict.label}
                  </div>
                )}
                {verdict?.msg && <div className="score-message">{verdict.msg}</div>}
                <button className="btn btn-yellow" onClick={() => startRef.current()}>Try Again</button>
                <button className="btn btn-dark" onClick={handleShare}>Share Score</button>
                {shareMsg && <p className="feedback-text">{shareMsg}</p>}
              </div>
            )}
          </div>

          {/* ── Column 3: Personal Best ── */}
          <div className="col-lb">
            <PersonalBestTable entry={pbEntry} scoreUnit={pbScoreUnit || 'pts'} loading={pbLoading} />
          </div>

        </div>
        <Footer />
      </div>
    </>
  )
}
