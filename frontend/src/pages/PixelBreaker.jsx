import { useRef, useState, useEffect } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import Leaderboard from '../components/Leaderboard'
import { useLeaderboard } from '../hooks/useLeaderboard'

const GAME_DURATION = 20
const MAX_PARTICLES = 400
const COMBO_WINDOW = 800

function randomBetween(a, b) { return a + Math.random() * (b - a) }

function getChaosColor(score) {
  const hue = (score * 1.2 + Date.now() / 20) % 360
  return `hsl(${hue}, ${Math.min(100, 40 + score * 0.1)}%, ${Math.max(40, 65 - score * 0.05)}%)`
}

function getTag(score) {
  if (score > 2200) return { tag: 'DESTROYER', color: '#FF6B6B' }
  if (score > 1500) return { tag: 'BRUISER', color: '#FF9F43' }
  if (score > 1000)  return { tag: 'SLUGGER', color: '#FFD93D' }
  if (score >= 500) return { tag: 'TAPPER', color: '#74C0FC' }
  return { tag: 'TICKLED IT', color: '#aaa' }
}

const CAPTIONS = {
  DESTROYER: [
    "The canvas filed a restraining order. Too late.",
    "Scientists are calling. They want to study your fingers.",
    "Your mouse is weeping. It didn't sign up for this.",
    "You didn't click the canvas. You deleted it from existence.",
    "Historians will refer to this as The Great Pixel Massacre.",
  ],
  BRUISER: [
    "The pixels had families. Just saying.",
    "Your clicking speed is someone else's anxiety attack.",
    "You clicked so hard the monitor needed a moment.",
    "That was violent. Impressively violent.",
    "The canvas survived. But it will never be the same.",
  ],
  SLUGGER: [
    "Not bad. Your index finger deserves a raise.",
    "Respectable damage. The pixels took note and fled.",
    "You came. You clicked. You mostly conquered.",
    "Solid. Like a firm handshake but more chaotic.",
    "The canvas felt that. It won't admit it though.",
  ],
  TAPPER: [
    "You were there. The pixels were there. Something happened.",
    "A noble effort. The canvas is fine but appreciated the attention.",
    "You tapped. It registered. Progress.",
    "Like a woodpecker. Dedicated but not exactly threatening.",
    "The pixels clapped politely and went home.",
  ],
  'TICKLED IT': [
    "The pixels laughed. Then they went home for dinner.",
    "The canvas felt a light breeze. Was that you?",
    "You tried. The canvas did not notice.",
    "Somewhere a pixel yawned.",
    "Your mouse is questioning your friendship.",
  ],
}

function getWittyCaption(score) {
  const { tag } = getTag(score)
  const pool = CAPTIONS[tag]
  return pool[Math.floor(Math.random() * pool.length)]
}

function playHitSound(combo, score, ctx) {
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const dist = ctx.createWaveShaper()
    const chaos = Math.min(100, score * 0.1)
    const curve = new Float32Array(256)
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1
      curve[i] = ((Math.PI + chaos) * x) / (Math.PI + chaos * Math.abs(x))
    }
    dist.curve = curve
    osc.connect(dist); dist.connect(gain); gain.connect(ctx.destination)
    const freq = Math.max(80, 600 - score * 0.5 + combo * 30)
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.25)
    osc.type = combo >= 3 ? 'sawtooth' : 'triangle'
    gain.gain.setValueAtTime(Math.min(0.4, 0.2 + combo * 0.05), ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25)
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.25)
  } catch { }
}

function playExplosionSound(ctx) {
  try {
    const bufferSize = ctx.sampleRate * 1.5
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 0.5)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(1, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5)
    source.connect(gain); gain.connect(ctx.destination); source.start()
  } catch { }
}

export default function PixelBreaker() {
  const canvasRef = useRef(null)
  const particlesRef = useRef([])
  const animFrameRef = useRef(null)
  const scoreRef = useRef(0)
  const comboRef = useRef(1)
  const lastClickRef = useRef(0)
  const countdownRef = useRef(null)
  const floatersRef = useRef([])
  const audioCtxRef = useRef(null)
  const nameRef = useRef('anonymous_user')
  const finalScoreRef = useRef(0)
  const captionRef = useRef('')

  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION)
  const [phase, setPhase] = useState('idle')
  const [shaking, setShaking] = useState(false)
  const [shakeAmt, setShakeAmt] = useState(0)
  const { leaderboard, addEntry, clearLeaderboard } = useLeaderboard('pixelbreaker_leaderboard', 10)
  const [nameInput, setNameInput] = useState('')
  const [finalScore, setFinalScore] = useState(0)
  const [shareMsg, setShareMsg] = useState('')
  const [caption, setCaption] = useState('')

  function getAudioCtx() {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume()
    }
    return audioCtxRef.current
  }

  useEffect(() => {
    const stored = localStorage.getItem('brainrotter_username')
    if (stored) {
      setNameInput(stored)
      nameRef.current = stored
    }
  }, [])

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) audioCtxRef.current.close()
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    function draw() {
      const s = scoreRef.current
      const chaos = Math.min(100, s * 0.1)
      const bgL = Math.max(5, 95 - chaos * 0.9)
      ctx.fillStyle = `hsl(${(chaos * 2) % 360}, ${chaos * 0.3}%, ${bgL}%)`
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      if (chaos > 20) {
        const gridSize = Math.max(10, 40 - chaos * 0.3)
        ctx.strokeStyle = `hsla(${(chaos * 4) % 360}, 80%, 60%, ${chaos * 0.004})`
        ctx.lineWidth = 1
        for (let x = 0; x < canvas.width; x += gridSize) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke()
        }
        for (let y = 0; y < canvas.height; y += gridSize) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke()
        }
      }

      particlesRef.current = particlesRef.current.filter(p => p.alpha > 0.01)
      particlesRef.current.forEach(p => {
        p.x += p.vx; p.y += p.vy
        p.vy += p.gravity; p.vx *= 0.97
        p.alpha -= p.fade
        p.rotation += p.rotationSpeed
        ctx.save()
        ctx.globalAlpha = Math.max(0, p.alpha)
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.fillStyle = p.color
        if (p.type === 'shard') {
          ctx.beginPath()
          ctx.moveTo(0, -p.size)
          ctx.lineTo(p.size * 0.4, p.size * 0.5)
          ctx.lineTo(-p.size * 0.4, p.size * 0.5)
          ctx.closePath(); ctx.fill()
        } else if (p.type === 'ring') {
          ctx.strokeStyle = p.color
          ctx.lineWidth = 3
          ctx.globalAlpha = Math.max(0, p.alpha)
          ctx.beginPath()
          ctx.arc(0, 0, p.size, 0, Math.PI * 2)
          ctx.stroke()
          p.size += 4
        } else {
          ctx.beginPath()
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      })

      floatersRef.current = floatersRef.current.filter(f => f.alpha > 0.01)
      floatersRef.current.forEach(f => {
        f.y -= 1.5
        f.alpha -= 0.018
        ctx.save()
        ctx.globalAlpha = Math.max(0, f.alpha)
        ctx.font = `bold ${f.size}px 'Archivo Black', sans-serif`
        ctx.fillStyle = f.color
        ctx.textAlign = 'center'
        ctx.fillText(f.text, f.x, f.y)
        ctx.restore()
      })

      animFrameRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [])

  function startGame() {
    scoreRef.current = 0
    comboRef.current = 1
    particlesRef.current = []
    floatersRef.current = []
    setScore(0)
    setCombo(1)
    setTimeLeft(GAME_DURATION)
    setPhase('playing')
    setShareMsg('')
    setCaption('')

    let t = GAME_DURATION
    countdownRef.current = setInterval(() => {
      t -= 1
      setTimeLeft(t)
      if (t <= 0) {
        clearInterval(countdownRef.current)
        const s = scoreRef.current
        finalScoreRef.current = s
        setFinalScore(s)
        const c = getWittyCaption(s)
        captionRef.current = c
        setCaption(c)
        setPhase('done')
        playExplosionSound(getAudioCtx())
        const name = nameRef.current.trim() || 'anonymous_user'
        const { tag, color } = getTag(s)
        addEntry({ name, score: s, tag, tagColor: color })
      }
    }, 1000)
  }

  function spawnHitParticles(x, y, combo, score) {
    const chaos = Math.min(100, score * 0.1)
    const count = Math.floor(10 + combo * 6 + chaos * 0.2)
    const newP = []
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(0, Math.PI * 2)
      const speed = randomBetween(3, 8 + combo * 2 + chaos * 0.05)
      newP.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - randomBetween(1, 5),
        size: randomBetween(4, 12 + combo * 2),
        color: getChaosColor(score),
        alpha: 1, fade: randomBetween(0.015, 0.025),
        rotation: randomBetween(0, Math.PI * 2),
        rotationSpeed: randomBetween(-0.25, 0.25),
        gravity: randomBetween(0.1, 0.35),
        type: Math.random() > 0.4 ? 'shard' : 'circle',
      })
    }
    newP.push({
      x, y, vx: 0, vy: 0,
      size: 10 + combo * 5,
      color: getChaosColor(score),
      alpha: 0.8, fade: 0.04,
      rotation: 0, rotationSpeed: 0,
      gravity: 0, type: 'ring',
    })
    if (combo >= 3) {
      newP.push({
        x, y, vx: 0, vy: 0,
        size: 5, color: '#fff',
        alpha: 0.6, fade: 0.05,
        rotation: 0, rotationSpeed: 0,
        gravity: 0, type: 'ring',
      })
    }
    particlesRef.current = [...particlesRef.current, ...newP].slice(-MAX_PARTICLES)
  }

  function spawnFloater(x, y, combo) {
    floatersRef.current.push({
      x, y: y - 20,
      text: combo >= 2 ? `x${combo} COMBO!` : `+${combo}`,
      color: combo >= 5 ? '#FF6B6B' : combo >= 3 ? '#FF9F43' : combo >= 2 ? '#FFD93D' : '#fff',
      size: Math.min(32, 14 + combo * 3),
      alpha: 1,
    })
  }

  function triggerShake(combo, score) {
    const chaos = Math.min(100, score * 0.1)
    const intensity = Math.min(20, combo * 2 + chaos * 0.1)
    setShakeAmt(intensity)
    setShaking(true)
    setTimeout(() => setShaking(false), 250)
  }

  function handleHit(x, y) {
    if (phase !== 'playing') return
    const now = Date.now()
    const timeSinceLast = now - lastClickRef.current
    lastClickRef.current = now

    let newCombo = timeSinceLast < COMBO_WINDOW ? comboRef.current + 1 : 1
    newCombo = Math.min(newCombo, 10)
    comboRef.current = newCombo
    setCombo(newCombo)

    const newScore = scoreRef.current + newCombo
    scoreRef.current = newScore
    setScore(newScore)

    spawnHitParticles(x, y, newCombo, newScore)
    spawnFloater(x, y, newCombo)
    playHitSound(newCombo, newScore, getAudioCtx())
    triggerShake(newCombo, newScore)
  }

  function handleCanvasClick(e) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    handleHit(
      (e.clientX - rect.left) * scaleX,
      (e.clientY - rect.top) * scaleY
    )
  }

  function handleTouchStart(e) {
    e.preventDefault()
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    Array.from(e.touches).forEach(touch => {
      handleHit(
        (touch.clientX - rect.left) * scaleX,
        (touch.clientY - rect.top) * scaleY
      )
    })
  }

  async function handleShare() {
    const s = finalScoreRef.current
    const { tag, color } = getTag(s)
    const c = captionRef.current
    try {
      const width = 480
      const height = 260
      const offscreen = document.createElement('canvas')
      offscreen.width = width
      offscreen.height = height
      const ctx = offscreen.getContext('2d')

      ctx.fillStyle = '#f5f0e8'
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = '#111'
      ctx.fillRect(0, 0, width, 64)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 18px Arial'
      ctx.textAlign = 'left'
      ctx.fillText('Pixel Breaker', 24, 30)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(width - 120, 14, 96, 28, 999)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 11px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(tag, width - 72, 33)
      ctx.fillStyle = '#aaa'
      ctx.font = '12px Arial'
      ctx.textAlign = 'left'
      ctx.fillText('20 sec · click as fast as you can', 24, 52)
      ctx.fillStyle = '#111'
      ctx.font = 'bold 72px Arial'
      ctx.textAlign = 'left'
      ctx.fillText(s, 24, 150)
      ctx.fillStyle = '#aaa'
      ctx.font = 'bold 16px Arial'
      ctx.fillText('pts', 24, 172)
      ctx.fillStyle = '#555'
      ctx.font = 'italic 13px Arial'
      const words = c.split(' ')
      let line = ''
      let lineY = 200
      for (const word of words) {
        const test = line + word + ' '
        if (ctx.measureText(test).width > width - 48 && line !== '') {
          ctx.fillText(line.trim(), 24, lineY)
          line = word + ' '
          lineY += 18
        } else {
          line = test
        }
      }
      ctx.fillText(line.trim(), 24, lineY)
      ctx.fillStyle = '#bbb'
      ctx.font = '11px Arial'
      ctx.textAlign = 'center'
      ctx.fillText('brainrot — pick something pointless to do', width / 2, height - 12)

      await new Promise((resolve, reject) => {
        offscreen.toBlob(async blob => {
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
            resolve()
          } catch (e) { reject(e) }
        })
      })
      setShareMsg('Score image copied!')
    } catch {
      setShareMsg('Copy failed — try a different browser.')
    }
  }

  const { tag: currentTag, color: currentTagColor } = getTag(finalScore)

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
        .canvas-wrapper {
          width: 100%;
          border: 3px solid #111;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 6px 6px 0 #111;
          cursor: crosshair;
          touch-action: none;
          user-select: none;
          flex: 1;
          position: relative;
        }
        canvas { width: 100%; height: 100%; display: block; }
        .meter-track {
          width: 100%;
          height: 18px;
          background: #fff;
          border: 3px solid #111;
          border-radius: 999px;
          overflow: hidden;
          box-shadow: 3px 3px 0 #111;
        }
        .meter-fill {
          height: 100%;
          border-radius: 999px;
          transition: width 0.1s ease, background 0.3s;
        }
        .btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          padding: 12px 28px;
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
        .btn-red { background: #FF6B6B; color: #fff; }
        .btn-dark { background: #111; color: #fff; }
        .score-block { animation: popIn 0.4s cubic-bezier(.34,1.56,.64,1); }
        .combo-badge {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(1rem, 3vw, 1.4rem);
          padding: 4px 14px;
          border-radius: 999px;
          border: 3px solid #111;
          box-shadow: 3px 3px 0 #111;
          transition: background 0.2s, transform 0.1s;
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
        .name-input:disabled { opacity: 0.5; cursor: not-allowed; }
        .feedback-text {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          font-weight: 600;
          text-align: center;
          color: #6BCB77;
        }
        .game-layout {
          display: flex;
          gap: 24px;
          align-items: stretch;
          flex-wrap: wrap;
        }
        .col-play {
          flex: 0 0 calc(40% - 16px);
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .col-score {
          flex: 0 0 calc(20% - 16px);
          min-width: 160px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .col-lb {
          flex: 0 0 calc(40% - 16px);
          min-width: 0;
        }
        @media (max-width: 800px) {
          .col-play, .col-score, .col-lb { flex: 0 0 100%; }
        }
        @keyframes popIn {
          from { transform: scale(0.7); opacity: 0; }
          to   { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <Header title="Pixel Breaker" description="Click fast. Combo hard. Destroy everything." showBack />

      <div className="page-layout">
        <div style={{ maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
          <div className="game-layout">

            {/* ── Col 1: Canvas ── */}
            <div className="col-play">

              {/* Name input */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%' }}>
                <label style={{
                  fontFamily: '"DM Sans", sans-serif',
                  fontSize: '0.8rem',
                  color: '#555',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}>
                  Your name
                </label>
                <input
                  className="name-input"
                  type="text"
                  value={nameInput}
                  onChange={e => {
                    setNameInput(e.target.value)
                    nameRef.current = e.target.value
                  }}
                  onBlur={() => {
                    const val = nameInput.trim() === '' ? 'anonymous_user' : nameInput.trim()
                    setNameInput(val)
                    nameRef.current = val
                  }}
                  maxLength={20}
                  placeholder="anonymous_user"
                  disabled={phase === 'playing'}
                />
              </div>

              {/* Canvas */}
              <div
                className="canvas-wrapper"
                style={{
                  transform: shaking
                    ? `translate(${randomBetween(-shakeAmt, shakeAmt)}px, ${randomBetween(-shakeAmt, shakeAmt)}px) rotate(${randomBetween(-1, 1)}deg)`
                    : 'translate(0,0) rotate(0deg)',
                  transition: shaking ? 'none' : 'transform 0.15s',
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={900}
                  height={900}
                  onClick={handleCanvasClick}
                  onTouchStart={handleTouchStart}
                />

                {/* Canvas overlay — idle or done */}
                {(phase === 'idle' || phase === 'done') && (
                  <div style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '16px',
                    background: 'rgba(245, 240, 232, 0.92)',
                    backdropFilter: 'blur(2px)',
                    borderRadius: '13px',
                    padding: '32px',
                    textAlign: 'center',
                  }}>
                    {phase === 'idle' ? (
                      <>
                        <div style={{
                          fontFamily: '"Archivo Black", sans-serif',
                          fontSize: 'clamp(1.2rem, 3vw, 1.8rem)',
                          color: '#111',
                          lineHeight: 1.3,
                          letterSpacing: '-0.5px',
                        }}>
                          Click as fast as you can.<br />Build combos.<br />Score as high as possible.
                        </div>
                        <div style={{
                          fontFamily: '"DM Sans", sans-serif',
                          fontSize: '0.85rem',
                          color: '#777',
                          lineHeight: 1.5,
                          maxWidth: '280px',
                        }}>
                          Rapid clicks build your combo multiplier. You have 20 seconds.
                        </div>
                        <button
                          className="btn btn-red"
                          style={{ width: 'auto', padding: '14px 40px', fontSize: '1.1rem' }}
                          onClick={startGame}
                        >
                          💥 Start
                        </button>
                      </>
                    ) : (
                      <>
                        <div style={{
                          fontFamily: '"Archivo Black", sans-serif',
                          fontSize: 'clamp(0.65rem, 1.5vw, 0.75rem)',
                          letterSpacing: '2px',
                          textTransform: 'uppercase',
                          color: '#aaa',
                        }}>Time's up</div>
                        <div style={{
                          fontFamily: '"Archivo Black", sans-serif',
                          fontSize: 'clamp(3rem, 8vw, 5rem)',
                          color: '#111',
                          lineHeight: 1,
                          letterSpacing: '-3px',
                        }}>
                          {finalScore}
                        </div>
                        <span style={{
                          background: currentTagColor,
                          color: '#fff',
                          fontFamily: '"Archivo Black", sans-serif',
                          fontSize: '0.7rem',
                          letterSpacing: '1.5px',
                          padding: '4px 14px',
                          borderRadius: '999px',
                          border: '2px solid #111',
                        }}>
                          {currentTag}
                        </span>
                        <div style={{
                          fontFamily: '"DM Sans", sans-serif',
                          fontSize: '0.85rem',
                          color: '#555',
                          fontStyle: 'italic',
                          maxWidth: '300px',
                          lineHeight: 1.5,
                        }}>
                          {caption}
                        </div>
                        <button
                          className="btn btn-red"
                          style={{ width: 'auto', padding: '14px 40px', fontSize: '1.1rem' }}
                          onClick={startGame}
                        >
                          💥 Play Again
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Timer bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{
                  fontFamily: '"Archivo Black", sans-serif',
                  fontSize: '0.65rem',
                  letterSpacing: '2px',
                  textTransform: 'uppercase',
                  color: '#111',
                  whiteSpace: 'nowrap',
                }}>
                  {timeLeft}s
                </span>
                <div className="meter-track" style={{ flex: 1 }}>
                  <div className="meter-fill" style={{
                    width: `${(timeLeft / GAME_DURATION) * 100}%`,
                    background: timeLeft <= 5 ? '#FF6B6B' : '#74C0FC',
                  }} />
                </div>
              </div>
            </div>

            {/* ── Col 2: Score ── */}
            <div className="col-score">
              {phase === 'playing' && (
                <>
                  <div style={{
                    fontFamily: '"Archivo Black", sans-serif',
                    fontSize: '0.6rem',
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                    color: '#aaa',
                  }}>Combo</div>
                  <div
                    className="combo-badge"
                    style={{
                      background: combo >= 5 ? '#FF6B6B' : combo >= 3 ? '#FF9F43' : combo >= 2 ? '#FFD93D' : '#f5f0e8',
                      color: '#111',
                      transform: combo > 1 ? 'scale(1.08)' : 'scale(1)',
                      alignSelf: 'flex-start',
                    }}
                  >
                    x{combo}
                  </div>
                  <div style={{
                    fontFamily: '"Archivo Black", sans-serif',
                    fontSize: '0.6rem',
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                    color: '#aaa',
                    marginTop: '8px',
                  }}>Score</div>
                  <div style={{
                    fontFamily: '"Archivo Black", sans-serif',
                    fontSize: 'clamp(2rem, 5vw, 3rem)',
                    color: '#111',
                    lineHeight: 1,
                    letterSpacing: '-2px',
                  }}>
                    {score}
                  </div>
                </>
              )}

              {phase === 'done' && (
                <div className="score-block" style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  padding: '20px',
                  background: '#fff',
                  border: '3px solid #111',
                  borderRadius: '16px',
                  boxShadow: '6px 6px 0 #111',
                }}>
                  <div style={{
                    fontFamily: '"Archivo Black", sans-serif',
                    fontSize: '0.6rem',
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                    color: '#aaa',
                  }}>Final Score</div>
                  <div style={{
                    fontFamily: '"Archivo Black", sans-serif',
                    fontSize: 'clamp(2rem, 6vw, 3.5rem)',
                    color: '#111',
                    lineHeight: 1,
                    letterSpacing: '-2px',
                  }}>
                    {finalScore}
                  </div>
                  <span style={{
                    background: currentTagColor,
                    color: '#fff',
                    fontFamily: '"Archivo Black", sans-serif',
                    fontSize: '0.7rem',
                    letterSpacing: '1.5px',
                    padding: '4px 12px',
                    borderRadius: '999px',
                    border: '2px solid #111',
                    alignSelf: 'flex-start',
                  }}>
                    {currentTag}
                  </span>
                  <div style={{
                    fontFamily: '"DM Sans", sans-serif',
                    fontSize: '0.82rem',
                    color: '#555',
                    fontStyle: 'italic',
                    lineHeight: 1.5,
                  }}>
                    {caption}
                  </div>
                  <button className="btn btn-dark" onClick={handleShare}>
                    Share Score
                  </button>
                  {shareMsg && <p className="feedback-text">{shareMsg}</p>}
                </div>
              )}
            </div>

            {/* ── Col 3: Leaderboard ── */}
            <div className="col-lb">
              <Leaderboard entries={leaderboard} scoreUnit="pts" onClear={clearLeaderboard} />
            </div>

          </div>
        </div>
        <Footer />
      </div>
    </>
  )
}