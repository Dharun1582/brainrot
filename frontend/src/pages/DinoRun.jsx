import { useRef, useState, useEffect, useCallback } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import Leaderboard from '../components/Leaderboard'
import { useLeaderboard } from '../hooks/useLeaderboard'

const W = 900
const H = 400
const GROUND_Y = H - 60
const DINO_X = 80
const DINO_W = 50
const DINO_H = 60
const GRAVITY = 0.6
const JUMP_FORCE = -13
const INITIAL_SPEED = 5
const SPEED_INCREMENT = 0.002
const OBSTACLE_INTERVAL_BASE_MIN = 90
const OBSTACLE_INTERVAL_BASE_MAX = 140

function getTag(score) {
  if (score >= 3000) return { tag: 'EXTINCTION EVENT', color: '#FF6B6B' }
  if (score >= 1500) return { tag: 'APEX PREDATOR', color: '#FF9F43' }
  if (score >= 700)  return { tag: 'SURVIVOR', color: '#FFD93D' }
  if (score >= 250)  return { tag: 'STILL TRYING', color: '#74C0FC' }
  return { tag: 'TRIPPED ON DAY 1', color: '#aaa' }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function drawDino(ctx, x, y, frame) {
  const w = DINO_W
  const h = DINO_H
  ctx.fillStyle = '#111'
  drawRoundedRect(ctx, x, y + h * 0.3, w * 0.7, h * 0.5, 6); ctx.fill()
  drawRoundedRect(ctx, x + w * 0.25, y, w * 0.6, h * 0.4, 6); ctx.fill()
  ctx.fillStyle = '#f5f0e8'
  ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.12, 5, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#111'
  ctx.beginPath(); ctx.arc(x + w * 0.73, y + h * 0.13, 2.5, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#111'
  ctx.beginPath()
  ctx.moveTo(x, y + h * 0.5)
  ctx.lineTo(x - w * 0.3, y + h * 0.7)
  ctx.lineTo(x, y + h * 0.75)
  ctx.closePath(); ctx.fill()
  const legOffset = frame % 2 === 0 ? 4 : -4
  drawRoundedRect(ctx, x + w * 0.15, y + h * 0.75, w * 0.15, h * 0.28 + legOffset, 4); ctx.fill()
  drawRoundedRect(ctx, x + w * 0.38, y + h * 0.75, w * 0.15, h * 0.28 - legOffset, 4); ctx.fill()
}

function drawCactus(ctx, x, type) {
  ctx.fillStyle = '#2d6a2d'
  if (type === 'small') {
    drawRoundedRect(ctx, x + 10, GROUND_Y - 40, 18, 40, 4); ctx.fill()
    drawRoundedRect(ctx, x, GROUND_Y - 55, 12, 25, 4); ctx.fill()
    drawRoundedRect(ctx, x, GROUND_Y - 55, 22, 10, 4); ctx.fill()
  } else if (type === 'large') {
    drawRoundedRect(ctx, x + 12, GROUND_Y - 60, 22, 60, 4); ctx.fill()
    drawRoundedRect(ctx, x, GROUND_Y - 75, 14, 35, 4); ctx.fill()
    drawRoundedRect(ctx, x, GROUND_Y - 75, 26, 12, 4); ctx.fill()
    drawRoundedRect(ctx, x + 24, GROUND_Y - 65, 14, 30, 4); ctx.fill()
    drawRoundedRect(ctx, x + 22, GROUND_Y - 65, 28, 12, 4); ctx.fill()
  } else {
    drawRoundedRect(ctx, x + 8, GROUND_Y - 40, 16, 40, 4); ctx.fill()
    drawRoundedRect(ctx, x + 32, GROUND_Y - 50, 16, 50, 4); ctx.fill()
    drawRoundedRect(ctx, x, GROUND_Y - 52, 20, 10, 4); ctx.fill()
    drawRoundedRect(ctx, x + 28, GROUND_Y - 62, 24, 10, 4); ctx.fill()
  }
}

function drawBird(ctx, x, y, frame) {
  ctx.fillStyle = '#555'
  const wingOffset = frame % 2 === 0 ? -6 : 6
  ctx.beginPath(); ctx.ellipse(x + 20, y + 10, 18, 8, 0, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x + 10, y + 10)
  ctx.quadraticCurveTo(x + 20, y + wingOffset, x + 30, y + 10)
  ctx.lineWidth = 3; ctx.strokeStyle = '#555'; ctx.stroke()
  ctx.fillStyle = '#FF9F43'
  ctx.beginPath()
  ctx.moveTo(x + 36, y + 10); ctx.lineTo(x + 44, y + 8); ctx.lineTo(x + 36, y + 14)
  ctx.closePath(); ctx.fill()
}

function playDinoJumpSound(audioCtx) {
  try {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.connect(gain); gain.connect(audioCtx.destination)
    osc.type = 'square'
    osc.frequency.setValueAtTime(180, audioCtx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(520, audioCtx.currentTime + 0.06)
    osc.frequency.exponentialRampToValueAtTime(180, audioCtx.currentTime + 0.14)
    gain.gain.setValueAtTime(0.35, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14)
    osc.start(audioCtx.currentTime); osc.stop(audioCtx.currentTime + 0.14)
  } catch {}
}

export default function DinoRun() {
  const canvasRef = useRef(null)
  const animFrameRef = useRef(null)
  const gameStateRef = useRef(null)
  const nameRef = useRef('anonymous_user')
  const audioCtxRef = useRef(null)
  const fahhhAudioRef = useRef(null)

  const [uploadedImages, setUploadedImages] = useState([])
  const [uploadedSounds, setUploadedSounds] = useState([])
  const [selectedImage, setSelectedImage] = useState('dino')
  const [selectedSound, setSelectedSound] = useState('dino')
  const selectedSoundRef = useRef('dino')
  const uploadedSoundsRef = useRef([])

  const [phase, setPhase] = useState('idle')
  const [nameInput, setNameInput] = useState('')
  const { leaderboard, addEntry, clearLeaderboard } = useLeaderboard('dinorun_leaderboard', 10)
  const [finalScore, setFinalScore] = useState(0)
  const [imageError, setImageError] = useState('')
  const [audioError, setAudioError] = useState('')
  const [imageTooltip, setImageTooltip] = useState(false)
  const [audioTooltip, setAudioTooltip] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('brainrotter_username')
    if (stored) {
      setNameInput(stored)
      nameRef.current = stored
    }
  }, [])

  useEffect(() => {
    fahhhAudioRef.current = new Audio('/sounds/fahhh.mp3')
    fahhhAudioRef.current.volume = 0.5
  }, [])

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 600)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => { selectedSoundRef.current = selectedSound }, [selectedSound])
  useEffect(() => { uploadedSoundsRef.current = uploadedSounds }, [uploadedSounds])

  function getAudioCtx() {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    return audioCtxRef.current
  }

  function playJumpSound() {
    const sound = selectedSoundRef.current
    if (sound === 'none') return
    if (sound === 'dino') {
      try {
        const ctx = getAudioCtx()
        if (ctx.state === 'suspended') {
          ctx.resume().then(() => playDinoJumpSound(ctx))
        } else {
          playDinoJumpSound(ctx)
        }
      } catch {}
    } else if (sound === 'fahhh') {
      if (fahhhAudioRef.current) {
        fahhhAudioRef.current.currentTime = 0
        fahhhAudioRef.current.play().catch(() => {})
      }
    } else {
      const idx = parseInt(sound)
      const entry = uploadedSoundsRef.current[idx]
      if (entry) { entry.audio.currentTime = 0; entry.audio.play().catch(() => {}) }
    }
  }

  function getActiveImage() {
    if (selectedImage === 'dino') return null
    const idx = parseInt(selectedImage)
    return uploadedImages[idx]?.img || null
  }

  function initGameState() {
    return {
      dinoY: GROUND_Y - DINO_H,
      dinoVY: 0,
      onGround: true,
      jumpsLeft: 2,
      speed: INITIAL_SPEED,
      score: 0,
      distanceTick: 0,
      frame: 0,
      obstacles: [],
      nextObstacleIn: OBSTACLE_INTERVAL_BASE_MAX,
      clouds: [
        { x: 200, y: 60, w: 80 },
        { x: 500, y: 40, w: 60 },
        { x: 750, y: 80, w: 100 },
      ],
      groundOffset: 0,
      dead: false,
    }
  }

  function jump(state) {
    if (state.jumpsLeft > 0) {
      state.dinoVY = JUMP_FORCE
      state.jumpsLeft -= 1
      playJumpSound()
    }
  }

  const handleJump = useCallback(() => {
    if (phase !== 'playing') return
    if (gameStateRef.current && !gameStateRef.current.dead) {
      jump(gameStateRef.current)
    }
  }, [phase])

  useEffect(() => {
    function onKey(e) {
      if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); handleJump() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleJump])

  function getObstacleInterval(speed) {
    const factor = Math.max(0.25, 1 - (speed - INITIAL_SPEED) * 0.05)
    const min = Math.floor(OBSTACLE_INTERVAL_BASE_MIN * factor)
    const max = Math.floor(OBSTACLE_INTERVAL_BASE_MAX * factor)
    const roll = Math.random()
    if (roll < 0.15) return Math.floor(min * 0.4)
    if (roll < 0.25) return Math.floor(max * 1.8)
    return min + Math.floor(Math.random() * (max - min))
  }

  function spawnObstacle(speed) {
    const pool = speed < 7
      ? ['cactus-small', 'cactus-small', 'cactus-large', 'bird-mid', 'bird-high']
      : speed < 10
      ? ['cactus-small', 'cactus-large', 'cactus-double', 'bird-low', 'bird-mid', 'bird-high']
      : ['cactus-small', 'cactus-large', 'cactus-double', 'cactus-double', 'bird-low', 'bird-mid', 'bird-high', 'bird-high']
    const birdHeights = { 'bird-low': GROUND_Y - 80, 'bird-mid': GROUND_Y - 140, 'bird-high': GROUND_Y - 200 }
    const type = pool[Math.floor(Math.random() * pool.length)]
    const obs = [{
      id: Math.random(),
      x: W + 20,
      type,
      y: type.startsWith('bird') ? birdHeights[type] : GROUND_Y,
    }]
    if (speed > 6 && Math.random() < 0.2) {
      const gap = 55 + Math.floor(Math.random() * 40)
      const type2 = pool[Math.floor(Math.random() * pool.length)]
      obs.push({
        id: Math.random(),
        x: W + 20 + gap,
        type: type2,
        y: type2.startsWith('bird') ? birdHeights[type2] : GROUND_Y,
      })
    }
    return obs
  }

  function getObstacleBounds(obs) {
    if (obs.type.startsWith('bird')) return { x: obs.x + 4, y: obs.y, w: 36, h: 20 }
    if (obs.type === 'cactus-small') return { x: obs.x + 6, y: GROUND_Y - 40, w: 26, h: 40 }
    if (obs.type === 'cactus-large') return { x: obs.x + 8, y: GROUND_Y - 60, w: 38, h: 60 }
    return { x: obs.x + 4, y: GROUND_Y - 50, w: 48, h: 50 }
  }

  function checkCollision(state) {
    const dino = { x: DINO_X + 6, y: state.dinoY + 6, w: DINO_W - 10, h: DINO_H - 8 }
    for (const obs of state.obstacles) {
      const ob = getObstacleBounds(obs)
      if (
        dino.x < ob.x + ob.w && dino.x + dino.w > ob.x &&
        dino.y < ob.y + ob.h && dino.y + dino.h > ob.y
      ) return true
    }
    return false
  }

  function startGame() {
    gameStateRef.current = initGameState()
    setPhase('playing')
    setFinalScore(0)
  }

  useEffect(() => {
    if (phase !== 'playing') return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const activeImg = getActiveImage()

    function loop() {
      const s = gameStateRef.current
      if (!s) return

      s.frame++
      s.speed += SPEED_INCREMENT
      s.distanceTick++
      if (s.distanceTick % 3 === 0) {
        s.score += Math.floor(1 + (s.speed - INITIAL_SPEED) * 0.3)
      }
      s.groundOffset = (s.groundOffset + s.speed) % W

      s.dinoVY += GRAVITY
      s.dinoY += s.dinoVY
      if (s.dinoY >= GROUND_Y - DINO_H) {
        s.dinoY = GROUND_Y - DINO_H
        s.dinoVY = 0
        s.onGround = true
        s.jumpsLeft = 2
      } else {
        s.onGround = false
      }

      s.nextObstacleIn--
      if (s.nextObstacleIn <= 0) {
        s.obstacles.push(...spawnObstacle(s.speed))
        s.nextObstacleIn = getObstacleInterval(s.speed)
      }
      s.obstacles = s.obstacles.map(o => ({ ...o, x: o.x - s.speed })).filter(o => o.x > -100)

      if (checkCollision(s)) {
        s.dead = true
        const finalS = s.score
        setFinalScore(finalS)
        setPhase('dead')
        const name = nameRef.current.trim() || 'anonymous_user'
        const { tag, color } = getTag(finalS)
        addEntry({ name, score: finalS, tag, tagColor: color })
        return
      }

      ctx.fillStyle = '#f5f0e8'
      ctx.fillRect(0, 0, W, H)

      s.clouds = s.clouds.map(c => ({ ...c, x: c.x - s.speed * 0.3 }))
      s.clouds = s.clouds.map(c =>
        c.x < -120 ? { x: W + 50, y: 30 + Math.random() * 80, w: 60 + Math.random() * 80 } : c
      )
      s.clouds.forEach(c => {
        ctx.fillStyle = '#e0dbd0'
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w / 2, 16, 0, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.ellipse(c.x - c.w * 0.2, c.y + 6, c.w * 0.3, 12, 0, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.ellipse(c.x + c.w * 0.2, c.y + 8, c.w * 0.25, 10, 0, 0, Math.PI * 2); ctx.fill()
      })

      ctx.fillStyle = '#111'
      ctx.fillRect(0, GROUND_Y, W, 3)
      ctx.strokeStyle = '#ccc'
      ctx.setLineDash([20, 30])
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(-s.groundOffset % 50, GROUND_Y + 12)
      ctx.lineTo(W, GROUND_Y + 12)
      ctx.stroke()
      ctx.setLineDash([])

      if (activeImg) {
        ctx.drawImage(activeImg, DINO_X, s.dinoY, DINO_W, DINO_H)
      } else {
        drawDino(ctx, DINO_X, s.dinoY, s.onGround ? Math.floor(s.frame / 8) : 0)
      }

      s.obstacles.forEach(obs => {
        if (obs.type.startsWith('bird')) drawBird(ctx, obs.x, obs.y, Math.floor(s.frame / 10))
        else drawCactus(ctx, obs.x, obs.type.replace('cactus-', ''))
      })

      ctx.fillStyle = '#111'
      ctx.font = 'bold 16px Arial'
      ctx.textAlign = 'right'
      ctx.fillText(`${s.score}`, W - 16, 30)
      ctx.textAlign = 'left'

      animFrameRef.current = requestAnimationFrame(loop)
    }

    animFrameRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [phase])

  function handleImageUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 200 * 1024) { setImageError('Image must be under 200KB'); return }
    setImageError('')
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    img.onload = () => {
      const label = file.name.length > 18 ? file.name.slice(0, 18) + '…' : file.name
      const newIdx = uploadedImages.length
      setUploadedImages(prev => [...prev, { label, img }])
      setSelectedImage(String(newIdx))
    }
    e.target.value = ''
  }

  function handleAudioUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 500 * 1024) { setAudioError('Audio must be under 500KB'); return }
    setAudioError('')
    const url = URL.createObjectURL(file)
    const audio = new Audio(url)
    audio.volume = 0.5
    const label = file.name.length > 18 ? file.name.slice(0, 18) + '…' : file.name
    const newIdx = uploadedSounds.length
    setUploadedSounds(prev => [...prev, { label, audio }])
    setSelectedSound(String(newIdx))
    e.target.value = ''
  }

  function handleCanvasClick() { if (phase === 'playing') handleJump() }
  function handleTouchStart(e) { e.preventDefault(); if (phase === 'playing') handleJump() }

  const uploadBtnStyle = (disabled) => ({
    fontFamily: '"Archivo Black", sans-serif',
    fontSize: '0.72rem',
    padding: '6px 14px',
    border: '3px solid #111',
    borderRadius: '999px',
    background: '#fff',
    boxShadow: '3px 3px 0 #111',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    whiteSpace: 'nowrap',
    display: 'inline-block',
  })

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
        .game-layout { display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap; }
        .col-canvas { flex: 0 0 calc(60% - 12px); min-width: 0; display: flex; flex-direction: column; gap: 14px; }
        .col-lb { flex: 0 0 calc(40% - 12px); min-width: 0; }
        @media (max-width: 800px) {
          .col-canvas, .col-lb { flex: 0 0 100%; }
          .col-lb-empty { display: none; }
        }
        .canvas-wrapper {
          position: relative; width: 100%;
          border: 3px solid #111; border-radius: 16px; overflow: hidden;
          box-shadow: 6px 6px 0 #111; touch-action: none; user-select: none;
          cursor: pointer; aspect-ratio: 9 / 4;
        }
        @media (max-width: 600px) {
          .canvas-wrapper { aspect-ratio: unset; height: 56vw; min-height: 200px; }
        }
        canvas { width: 100%; height: 100%; display: block; }
        .overlay {
          position: absolute; inset: 0; display: flex; flex-direction: column;
          align-items: center; justify-content: center; gap: 10px;
          background: rgba(245, 240, 232, 0.93); backdrop-filter: blur(2px);
          border-radius: 13px; padding: 16px; text-align: center;
        }
        .btn {
          font-family: 'Archivo Black', sans-serif; font-size: 1rem;
          padding: 12px 32px; border: 3px solid #111; border-radius: 999px;
          cursor: pointer; transition: transform 0.15s, box-shadow 0.15s;
          box-shadow: 4px 4px 0 #111; background: none;
        }
        .btn:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .btn-green { background: #6BCB77; color: #111; }
        .name-input {
          font-family: 'DM Sans', sans-serif; font-size: 0.85rem;
          padding: 7px 14px; border: 3px solid #111; border-radius: 999px;
          background: #f5f0e8; box-shadow: 3px 3px 0 #111;
          outline: none; width: 100%; text-align: center; color: #111;
        }
        .name-input:focus { box-shadow: 5px 5px 0 #111; }
        .name-input:disabled { opacity: 0.5; cursor: not-allowed; }
        .persona-select {
          font-family: 'DM Sans', sans-serif; font-size: 0.82rem;
          padding: 6px 28px 6px 12px; border: 3px solid #111; border-radius: 999px;
          background: #fff; box-shadow: 3px 3px 0 #111; outline: none;
          cursor: pointer; color: #111; appearance: none; -webkit-appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23111'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 10px center;
        }
        .persona-select:disabled { opacity: 0.5; cursor: not-allowed; }
        .tooltip-anchor { position: relative; display: inline-flex; align-items: center; }
        .tooltip-q {
          font-family: 'Archivo Black', sans-serif; font-size: 0.6rem;
          background: #111; color: #fff; border-radius: 50%;
          width: 14px; height: 14px; display: flex; align-items: center;
          justify-content: center; cursor: help; flex-shrink: 0;
        }
        .tooltip-box {
          position: absolute; bottom: calc(100% + 8px); left: 50%;
          transform: translateX(-50%); background: #111; color: #fff;
          font-family: 'DM Sans', sans-serif; font-size: 0.72rem;
          padding: 8px 12px; border-radius: 10px; white-space: nowrap;
          line-height: 1.6; z-index: 99; pointer-events: none;
          box-shadow: 3px 3px 0 rgba(0,0,0,0.2);
        }
        .tooltip-box::after {
          content: ''; position: absolute; top: 100%; left: 50%;
          transform: translateX(-50%); border: 5px solid transparent;
          border-top-color: #111;
        }
        .error-text { font-family: 'DM Sans', sans-serif; font-size: 0.72rem; color: #FF6B6B; }
        .tag-pill {
          font-family: 'Archivo Black', sans-serif; font-size: 0.7rem;
          letter-spacing: 1.5px; padding: 4px 14px; border-radius: 999px; border: 2px solid #111;
        }
        .mobile-tap-btn { display: none; }
        @media (max-width: 600px) {
          .mobile-tap-btn-visible {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            padding: 22px;
            background: #6BCB77;
            border: 3px solid #111;
            border-radius: 999px;
            box-shadow: 4px 4px 0 #111;
            font-family: 'Archivo Black', sans-serif;
            font-size: 1.1rem;
            color: #111;
            cursor: pointer;
            user-select: none;
            -webkit-tap-highlight-color: transparent;
            touch-action: none;
          }
          .mobile-tap-btn-visible:active {
            transform: translateY(2px);
            box-shadow: 2px 2px 0 #111;
          }
        }
        @keyframes popIn { from { transform: scale(0.7); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .pop { animation: popIn 0.4s cubic-bezier(.34,1.56,.64,1); }
      `}</style>

      <Header title="Dino Run" description="Jump. Survive. Don't trip." showBack />

      <div className="page-layout">
        <div style={{ maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
          <div className="game-layout">

            <div className="col-canvas">

              {/* Name */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '0.8rem', color: '#555', whiteSpace: 'nowrap', flexShrink: 0 }}>Your name</label>
                <input
                  className="name-input" type="text" value={nameInput}
                  onChange={e => { setNameInput(e.target.value); nameRef.current = e.target.value }}
                  onBlur={() => { const val = nameInput.trim() === '' ? 'anonymous_user' : nameInput.trim(); setNameInput(val); nameRef.current = val }}
                  maxLength={20} placeholder="anonymous_user" disabled={phase === 'playing'}
                />
              </div>

              {/* Persona selectors */}
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' }}>

                {/* Character */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '0.8rem', color: '#555' }}>Character</span>
                    <div className="tooltip-anchor">
                      <span className="tooltip-q" onMouseEnter={() => setImageTooltip(true)} onMouseLeave={() => setImageTooltip(false)}>?</span>
                      {imageTooltip && <div className="tooltip-box">Formats: JPG, PNG, GIF, WebP<br />Max size: 200KB<br />Recommended: square image</div>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <select
                      className="persona-select"
                      value={selectedImage}
                      onChange={e => setSelectedImage(e.target.value)}
                      disabled={phase === 'playing'}
                    >
                      <option value="dino">🦕 Dino (default)</option>
                      {uploadedImages.map((img, i) => (
                        <option key={i} value={String(i)}>🖼 {img.label}</option>
                      ))}
                    </select>
                    <label style={uploadBtnStyle(phase === 'playing')}>
                      + Upload
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={handleImageUpload}
                        disabled={phase === 'playing'}
                      />
                    </label>
                  </div>
                  {imageError && <span className="error-text">{imageError}</span>}
                </div>

                {/* Jump sound */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '0.8rem', color: '#555' }}>Jump sound</span>
                    <div className="tooltip-anchor">
                      <span className="tooltip-q" onMouseEnter={() => setAudioTooltip(true)} onMouseLeave={() => setAudioTooltip(false)}>?</span>
                      {audioTooltip && <div className="tooltip-box">Formats: MP3, WAV, OGG, M4A<br />Max size: 500KB<br />Short clips work best</div>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <select
                      className="persona-select"
                      value={selectedSound}
                      onChange={e => setSelectedSound(e.target.value)}
                      disabled={phase === 'playing'}
                    >
                      <option value="dino">🔊 Dino (default)</option>
                      <option value="none">🔇 No sound</option>
                      <option value="fahhh">🎵 Fahhhh</option>
                      {uploadedSounds.map((s, i) => (
                        <option key={i} value={String(i)}>🎵 {s.label}</option>
                      ))}
                    </select>
                    <label style={uploadBtnStyle(phase === 'playing')}>
                      + Upload
                      <input
                        type="file"
                        accept="audio/*"
                        style={{ display: 'none' }}
                        onChange={handleAudioUpload}
                        disabled={phase === 'playing'}
                      />
                    </label>
                  </div>
                  {audioError && <span className="error-text">{audioError}</span>}
                </div>

              </div>

              {/* Canvas */}
              <div className="canvas-wrapper" onClick={handleCanvasClick} onTouchStart={handleTouchStart}>
                <canvas ref={canvasRef} width={W} height={H} />

                {phase === 'idle' && (
                  <div className="overlay">
                    <div style={{ fontFamily: '"Archivo Black", sans-serif', fontSize: isMobile ? '0.9rem' : 'clamp(1.2rem, 3vw, 1.8rem)', color: '#111', lineHeight: 1.3 }}>
                      {isMobile
                        ? <>Jump cacti. Dodge birds. Survive.</>
                        : <>Jump over cacti.<br />Dodge the birds.<br />Survive as long as you can.</>
                      }
                    </div>
                    <div style={{ fontFamily: '"DM Sans", sans-serif', fontSize: isMobile ? '0.72rem' : '0.85rem', color: '#777', maxWidth: '280px', lineHeight: 1.4 }}>
                      {isMobile ? 'Tap the button below to jump. Double jump allowed.' : 'Space, click, or tap to jump. Double jump allowed. Speed increases over time.'}
                    </div>
                    <button
                      className="btn btn-green"
                      style={{ fontSize: isMobile ? '0.85rem' : '1rem', padding: isMobile ? '8px 20px' : '12px 32px' }}
                      onClick={e => {
                        e.stopPropagation()
                        try { getAudioCtx() } catch {}
                        startGame()
                      }}
                    >
                      🦕 Start Running
                    </button>
                  </div>
                )}

                {phase === 'dead' && (
                  <div className="overlay pop">
                    <div style={{ fontFamily: '"Archivo Black", sans-serif', fontSize: '0.65rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#aaa' }}>Game Over</div>
                    <div style={{ fontFamily: '"Archivo Black", sans-serif', fontSize: isMobile ? '2.5rem' : 'clamp(2.5rem, 7vw, 4rem)', color: '#111', lineHeight: 1, letterSpacing: '-2px' }}>{finalScore}</div>
                    <span className="tag-pill" style={{ background: currentTagColor, color: '#fff' }}>{currentTag}</span>
                    <button
                      className="btn btn-green"
                      style={{ fontSize: isMobile ? '0.85rem' : '1rem', padding: isMobile ? '8px 20px' : '12px 32px' }}
                      onClick={e => {
                        e.stopPropagation()
                        try { getAudioCtx() } catch {}
                        startGame()
                      }}
                    >
                      🦕 Run Again
                    </button>
                  </div>
                )}
              </div>

              {/* Mobile tap button — only when playing */}
              {isMobile && phase === 'playing' && (
                <div
                  className="mobile-tap-btn-visible"
                  onTouchStart={e => { e.preventDefault(); handleJump() }}
                >
                  👆 TAP TO JUMP
                </div>
              )}

              <div style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '0.75rem', color: '#aaa', textAlign: 'center' }}>
                Space / click / tap to jump · Double jump allowed
              </div>
            </div>

            <div className={`col-lb${leaderboard.length === 0 ? ' col-lb-empty' : ''}`}>
              <Leaderboard entries={leaderboard} scoreUnit="pts" onClear={clearLeaderboard} />
            </div>

          </div>
        </div>
        <Footer />
      </div>
    </>
  )
}