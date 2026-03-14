import { useState, useRef, useEffect, useCallback } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import Leaderboard from '../components/Leaderboard'
import { useLeaderboard } from '../hooks/useLeaderboard'

const FAIL_MSGS = [
  "A sloth has better reflexes.",
  "Your brain lagged harder than dial-up.",
  "Even Internet Explorer saw that coming.",
  "Blink and you're dead.",
  "The void called. You answered.",
]

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)] }

function playClickSound(audioCtx) {
  try {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.connect(gain); gain.connect(audioCtx.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(800, audioCtx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.04)
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.04)
    osc.start()
    osc.stop(audioCtx.currentTime + 0.04)
  } catch (e) {}
}

export default function ZigZag() {
  const [score, setScore] = useState(0)
  const [gameState, setGameState] = useState('idle') 
  const [countdown, setCountdown] = useState(null)
  const [failMsg, setFailMsg] = useState('')
  const { leaderboard, addEntry, clearLeaderboard } = useLeaderboard('zigzag_leaderboard', 10)
  const [nameInput, setNameInput] = useState('')
  const [restartCooldown, setRestartCooldown] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const gameStateRef = useRef('idle')
  const canRestartRef = useRef(true)
  const lastStateChangeRef = useRef(0)
  const audioCtxRef = useRef(null)

  useEffect(() => {
    const stored = localStorage.getItem('brainrotter_username')
    if (stored) setNameInput(stored)
    
    const checkMobile = () => setIsMobile(window.innerWidth < 600)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const gameRef = useRef({
    ballX: 0, ballY: 0,
    dirX: 1, dirY: -1, 
    speed: 1.8,
    pathSegments: [],
    pathWidth: 80,
    segmentLength: 85,
    zoom: 0.6, 
  })

  const getAudioCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    return audioCtxRef.current
  }

  useEffect(() => {
    gameStateRef.current = gameState
    lastStateChangeRef.current = Date.now()
  }, [gameState])

  const saveScore = useCallback(() => {
    const name = nameInput.trim() || 'anonymous_user'
    let tag, tagColor
    if (score >= 100) { tag = 'LEGEND'; tagColor = '#FFD93D' } 
    else if (score >= 50) { tag = 'PRO'; tagColor = '#6BCB77' } 
    else if (score >= 25) { tag = 'DECENT'; tagColor = '#4ECDC4' } 
    else if (score >= 10) { tag = 'BEGINNER'; tagColor = '#FF9F43' } 
    else { tag = 'NEWBIE'; tagColor = '#FF6B6B' }
    addEntry({ name, score, tag, tagColor, timestamp: Date.now() })
  }, [score, nameInput, addEntry])

  const generateNextSegment = (lastSeg, canvasWidth) => {
    const g = gameRef.current
    const scaledWidth = canvasWidth / g.zoom
    const padding = g.pathWidth + 60 

    const potentialNextXIfRight = lastSeg.x2 + g.segmentLength
    const potentialNextXIfLeft = lastSeg.x2 - g.segmentLength

    let newDir;
    if (potentialNextXIfRight > scaledWidth - padding) newDir = -1
    else if (potentialNextXIfLeft < padding) newDir = 1
    else {
      const centerDist = lastSeg.x2 - (scaledWidth / 2)
      const bias = centerDist / (scaledWidth / 2)
      newDir = Math.random() > (0.5 + bias * 0.45) ? 1 : -1
    }
    return { x1: lastSeg.x2, y1: lastSeg.y2, x2: lastSeg.x2 + newDir * g.segmentLength, y2: lastSeg.y2 - g.segmentLength, dir: newDir }
  }

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const g = gameRef.current
    const w = canvas.width
    const h = canvas.height
    
    ctx.save()
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#05050a'
    ctx.fillRect(0, 0, w, h)
    ctx.scale(g.zoom, g.zoom)
    
    const cameraY = g.ballY - (h / g.zoom) * 0.75
    ctx.translate(0, -cameraY)

    const hue = (180 + score * 2) % 360
    g.pathSegments.forEach((seg) => {
      ctx.beginPath()
      ctx.lineWidth = g.pathWidth
      ctx.lineCap = 'round'
      ctx.strokeStyle = `hsl(${hue}, 60%, 20%)`
      ctx.moveTo(seg.x1, seg.y1 + 14); ctx.lineTo(seg.x2, seg.y2 + 14); ctx.stroke()
      ctx.beginPath()
      ctx.strokeStyle = `hsl(${hue}, 70%, 45%)`
      ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke()
    })
    ctx.beginPath()
    ctx.arc(g.ballX, g.ballY, 18, 0, Math.PI * 2)
    ctx.fillStyle = '#FFD93D'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke()
    ctx.restore()
  }, [score])

  const initGame = useCallback(() => {
    const g = gameRef.current
    const canvas = canvasRef.current
    if (!canvas) return
    const baseWidth = 800 
    g.zoom = Math.min(0.6, (canvas.width / baseWidth) * 0.6)
    if (g.zoom < 0.35) g.zoom = 0.35
    const scaledW = canvas.width / g.zoom
    
    g.ballX = scaledW / 2; 
    g.ballY = 0; 
    g.dirX = 1; 
    g.dirY = -1; 
    g.speed = 1.8; 
    g.pathSegments = []
    
    // GUARANTEED START: The first segment is always Northeast (dir: 1)
    const firstSeg = { 
      x1: g.ballX, 
      y1: g.ballY, 
      x2: g.ballX + g.segmentLength, 
      y2: g.ballY - g.segmentLength, 
      dir: 1 
    }
    g.pathSegments.push(firstSeg)
    
    let curSeg = firstSeg
    for (let i = 0; i < 50; i++) {
      curSeg = generateNextSegment(curSeg, canvas.width)
      g.pathSegments.push(curSeg)
    }
    renderFrame()
  }, [renderFrame])

  const startCountdown = useCallback(() => {
    setGameState('starting'); setScore(0); setFailMsg(''); initGame()
    let count = 3; setCountdown(count)
    const interval = setInterval(() => {
      count -= 1
      if (count === 0) { 
        clearInterval(interval)
        setCountdown(null)
        setGameState('playing') 
      } 
      else { setCountdown(count) }
    }, 1000)
  }, [initGame])

  const handleAction = useCallback((e) => {
    if (e) e.preventDefault()
    const state = gameStateRef.current
    const now = Date.now()

    if (now - lastStateChangeRef.current < 200) return

    if (navigator.vibrate) navigator.vibrate(15)
    const ctx = getAudioCtx()
    if (ctx.state === 'suspended') ctx.resume()
    playClickSound(ctx)

    if (state === 'idle' || state === 'dead') {
      if (!canRestartRef.current) return
      startCountdown()
    } else if (state === 'playing') {
      gameRef.current.dirX *= -1
      setScore(s => s + 1)
    }
  }, [startCountdown])

  useEffect(() => {
    const handleKeyDown = (e) => { if (e.code === 'Space') handleAction(e) }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleAction])

  const gameLoop = useCallback(() => {
    if (gameStateRef.current !== 'playing') return
    const g = gameRef.current; const canvas = canvasRef.current
    if (!canvas) return
    g.speed = 1.8 + (Math.floor(score / 15) * 0.06)
    g.ballX += g.dirX * g.speed; g.ballY += g.dirY * g.speed
    let onPath = false
    for (const seg of g.pathSegments) {
      if (g.ballY <= seg.y1 && g.ballY >= seg.y2) {
        const t = (seg.y1 - g.ballY) / (seg.y1 - seg.y2)
        const expectedX = seg.x1 + t * (seg.x2 - seg.x1)
        if (Math.abs(g.ballX - expectedX) < g.pathWidth / 2 + 15) { onPath = true; break }
      }
    }
    if (!onPath) {
      setGameState('dead'); setFailMsg(pick(FAIL_MSGS)); saveScore()
      canRestartRef.current = false; setRestartCooldown(true)
      setTimeout(() => { canRestartRef.current = true; setRestartCooldown(false) }, 3000)
      return
    }
    const lastSeg = g.pathSegments[g.pathSegments.length - 1]
    if (g.ballY < lastSeg.y2 + (canvas.height / g.zoom)) {
      g.pathSegments.push(generateNextSegment(lastSeg, canvas.width))
    }
    if (g.pathSegments.length > 60) g.pathSegments.shift()
    renderFrame()
    animRef.current = requestAnimationFrame(gameLoop)
  }, [score, renderFrame, saveScore])

  useEffect(() => {
    if (gameState === 'playing') animRef.current = requestAnimationFrame(gameLoop)
    return () => cancelAnimationFrame(animRef.current)
  }, [gameState, gameLoop])

  useEffect(() => {
    if (gameState === 'starting') {
      const renderTick = () => {
        renderFrame()
        if (gameStateRef.current === 'starting') requestAnimationFrame(renderTick)
      }
      renderTick()
    }
  }, [gameState, renderFrame])

  useEffect(() => {
    const updateSize = () => {
      const canvas = canvasRef.current
      if (canvas) {
        canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight
        if (gameStateRef.current === 'idle') initGame()
      }
    }
    updateSize(); window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [initGame])

  return (
    <>
      <style>{`
        .game-layout { display: flex; flex-direction: column; gap: 24px; width: 100%; max-width: 1200px; margin: 0 auto; padding: 20px; box-sizing: border-box; min-height: 85vh; }
        @media (min-width: 960px) {
          .game-layout { flex-direction: row; align-items: stretch; height: 85vh; }
          .col-play { flex: 0 0 60%; }
          .col-lb { flex: 0 0 40%; overflow-y: auto; }
        }
        .card { background: #fdfaf5; border: 4px solid #111; border-radius: 20px; padding: 20px; box-shadow: 6px 6px 0 #111; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; }
        .canvas-wrapper { position: relative; flex-grow: 1; border: 4px solid #111; border-radius: 16px; overflow: hidden; background: #05050a; min-height: 400px; }
        @media (max-width: 600px) { .canvas-wrapper { height: 60vh; pointer-events: none; } }
        canvas { width: 100%; height: 100%; display: block; }
        .game-hud { position: absolute; top: 20px; left: 20px; display: flex; gap: 10px; pointer-events: none; z-index: 5; }
        .hud-item { background: rgba(0, 0, 0, 0.6); border: 2px solid #fff; border-radius: 12px; padding: 8px 20px; color: #fff; text-align: center; backdrop-filter: blur(4px); }
        .hud-label { font-size: 0.7rem; text-transform: uppercase; opacity: 0.8; letter-spacing: 1px; }
        .hud-value { font-family: 'Archivo Black', sans-serif; font-size: 1.8rem; color: #4ECDC4; line-height: 1.2; }
        .overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(0,0,0,0.85); color: #fff; text-align: center; padding: 20px; pointer-events: none; z-index: 10; }
        .overlay-starting { background: rgba(0,0,0,0.1); }
        .countdown-text { font-size: 8rem; font-family: 'Archivo Black', sans-serif; color: #FFD93D; text-shadow: 6px 6px 0 #111; animation: pop 1s infinite; }
        @keyframes pop { 0% { transform: scale(0.8); opacity: 0; } 50% { transform: scale(1.1); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
        .btn { font-family: 'Archivo Black', sans-serif; padding: 12px 24px; background: #FFD93D; border: 3px solid #111; border-radius: 50px; box-shadow: 4px 4px 0 #111; cursor: pointer; pointer-events: all; margin-top: 15px; transition: all 0.2s; }
        .btn:active { transform: translateY(4px); box-shadow: none; }
        .btn.disabled { background: #555 !important; color: #888 !important; box-shadow: none !important; transform: translateY(4px) !important; cursor: not-allowed !important; border-color: #333 !important; }
        .mobile-tap-btn { display: none; width: 100%; padding: 30px; background: #6BCB77; border: 4px solid #111; border-radius: 20px; box-shadow: 0 8px 0 #111; font-family: 'Archivo Black', sans-serif; font-size: 1.5rem; color: #111; user-select: none; -webkit-tap-highlight-color: transparent; margin-top: 10px; pointer-events: all; }
        @media (max-width: 600px) { .mobile-tap-btn { display: block; } }
        .mobile-tap-btn:active { transform: translateY(4px); box-shadow: 0 4px 0 #111; }
        .name-input { width: 100%; padding: 10px; border: 3px solid #111; border-radius: 10px; font-weight: bold; font-family: 'DM Sans', sans-serif; }
      `}</style>

      <Header title="ZigZag" description="Zig, Zag, or Hit the Bag. How long can you stay on track?" showBack />

      <div className="game-layout">
        <div className="col-play">
          <div className="card">
            <input className="name-input" value={nameInput} onChange={e => setNameInput(e.target.value)} placeholder="Username..." />
            <div className="canvas-wrapper" onPointerDown={!isMobile ? handleAction : undefined}>
              {gameState === 'playing' && (
                <div className="game-hud">
                  <div className="hud-item">
                    <div className="hud-label">Score</div>
                    <div className="hud-value">{score}</div>
                  </div>
                </div>
              )}
              <canvas ref={canvasRef} />
              {gameState === 'starting' && (
                <div className="overlay overlay-starting">
                  <div className="countdown-text">{countdown}</div>
                </div>
              )}
              {(gameState === 'idle' || gameState === 'dead') && (
                <div className="overlay">
                  <h1 style={{color: '#FFD93D', margin: 0, fontSize: '2.5rem'}}>{gameState === 'idle' ? 'ZIG ZAG' : 'OUT!'}</h1>
                  {gameState === 'dead' && (
                    <>
                      <div style={{fontSize: '2rem', margin: '10px 0', color: '#4ECDC4', fontWeight: 'bold'}}>SCORE: {score}</div>
                      <p style={{background: '#000', padding: '5px 10px'}}>{failMsg}</p>
                    </>
                  )}
                  {!isMobile && (
                    <button className={`btn ${restartCooldown ? 'disabled' : ''}`} onClick={handleAction}>
                      {restartCooldown ? 'WAIT...' : 'READY?'}
                    </button>
                  )}
                </div>
              )}
            </div>
            {isMobile && (
              <button className={`mobile-tap-btn ${restartCooldown && (gameState === 'dead' || gameState === 'idle') ? 'disabled' : ''}`} onPointerDown={handleAction}>
                {gameState === 'playing' ? 'TAP TO TURN' : (restartCooldown ? 'WAIT...' : 'START GAME')}
              </button>
            )}
          </div>
        </div>
        <div className="col-lb">
          <Leaderboard entries={leaderboard} scoreUnit="" onClear={clearLeaderboard} />
        </div>
      </div>
      <Footer />
    </>
  )
}