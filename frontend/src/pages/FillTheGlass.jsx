import { useState, useRef, useEffect, useCallback } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import Leaderboard from '../components/Leaderboard'
import { useLeaderboard } from '../hooks/useLeaderboard'

const MAX_LEADERBOARD = 10
const ROUNDS = 5

const LEVELS = [
  { target: 50, label: 'Warm Up', speed: 0.3 },
  { target: 75, label: 'Getting Real', speed: 0.4 },
  { target: 33, label: 'Tricky', speed: 0.5 },
  { target: 88, label: 'Precise', speed: 0.55 },
  { target: 62, label: 'Final Boss', speed: 0.65 },
]

const ROUND_MSGS = {
  perfect: ["Okay that was suspicious.", "Did you measure that?", "Your hands are illegal.", "A robot would be jealous."],
  great: ["Solid. Very solid.", "Your hands know what they're doing.", "Bartender energy.", "That was clean."],
  good: ["Not bad. Not great. Not bad.", "Your hands are trying.", "Acceptable. Barely.", "The glass is half... accurate."],
  meh: ["Were you looking?", "The line was right there.", "Close-ish. Kind of.", "Your hands had one job."],
  bad: ["The floor is wet now.", "That was a disaster.", "The glass is judging you.", "You spilled. Everywhere."],
}

const FINAL_MSGS = {
  god: ["You've clearly done this before. Suspicious.", "Are you a bartender? A surgeon? Both?", "Your hands should be insured."],
  great: ["Genuinely impressive.", "Your hands are your best feature.", "A career in bartending awaits."],
  decent: ["You tried. The glass noticed.", "Not embarrassing. Not impressive.", "Your hands are fine. Just fine."],
  shaky: ["Lay off the espresso.", "Your hands had a rough day.", "The glass survived. Barely."],
  bad: ["The floor is soaked.", "A toddler would've done better.", "Your hands are not your friends."],
}

function pick(pool) { return pool[Math.floor(Math.random() * pool.length)] }
function getRoundMsg(acc) {
  if (acc >= 98) return pick(ROUND_MSGS.perfect)
  if (acc >= 88) return pick(ROUND_MSGS.great)
  if (acc >= 70) return pick(ROUND_MSGS.good)
  if (acc >= 45) return pick(ROUND_MSGS.meh)
  return pick(ROUND_MSGS.bad)
}
function getVerdict(avg) {
  if (avg >= 97) return { tag: 'POURING GOD', color: '#FFD93D', msg: pick(FINAL_MSGS.god) }
  if (avg >= 88) return { tag: 'SURGEON', color: '#6BCB77', msg: pick(FINAL_MSGS.great) }
  if (avg >= 75) return { tag: 'STEADY HANDS', color: '#74C0FC', msg: pick(FINAL_MSGS.decent) }
  if (avg >= 55) return { tag: 'SHAKY', color: '#FF9F43', msg: pick(FINAL_MSGS.shaky) }
  return { tag: 'SPILLER', color: '#FF6B6B', msg: pick(FINAL_MSGS.bad) }
}

export default function FillTheGlass() {
  const [round, setRound] = useState(0)
  const [fillPercent, setFillPercent] = useState(0)
  const [pouring, setPouring] = useState(false)
  const [roundDone, setRoundDone] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [scores, setScores] = useState([])
  const { leaderboard, addEntry, clearLeaderboard } = useLeaderboard('filltheglass_leaderboard', MAX_LEADERBOARD)
  const [nameInput, setNameInput] = useState('')
  const [lastRoundAcc, setLastRoundAcc] = useState(null)
  const [lastRoundMsg, setLastRoundMsg] = useState('')
  const [finalVerdict, setFinalVerdict] = useState(null)
  const intervalRef = useRef(null)
  const nameRef = useRef('')
  const canvasRef = useRef(null)
  const fillRef = useRef(0)
  const audioCtxRef = useRef(null)
  const pourNodesRef = useRef(null)
  const waveOffsetRef = useRef(0)
  const bubblesRef = useRef([])

  useEffect(() => {
    const stored = localStorage.getItem('brainrotter_username')
    if (stored) {
      setNameInput(stored)
      nameRef.current = stored
    }
  }, [])

  function getAudioCtx() {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume()
    return audioCtxRef.current
  }

  function startPourSound() {
    try {
      const ctx = getAudioCtx()
      const bufferSize = ctx.sampleRate * 2
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1

      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true

      // Bandpass to make it sound like water
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 800
      bp.Q.value = 0.4

      const bp2 = ctx.createBiquadFilter()
      bp2.type = 'bandpass'
      bp2.frequency.value = 1600
      bp2.Q.value = 0.6

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.15)

      source.connect(bp)
      bp.connect(bp2)
      bp2.connect(gain)
      gain.connect(ctx.destination)
      source.start()
      pourNodesRef.current = { source, gain, ctx }
    } catch {}
  }

  function stopPourSound() {
    try {
      const nodes = pourNodesRef.current
      if (!nodes) return
      const { gain, source, ctx } = nodes
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15)
      source.stop(ctx.currentTime + 0.2)
      pourNodesRef.current = null
    } catch {}
  }

  useEffect(() => () => { stopPourSound(); audioCtxRef.current?.close() }, [])

  const currentLevel = LEVELS[Math.min(round, LEVELS.length - 1)]
  const targetPercent = currentLevel.target
  const fillSpeed = currentLevel.speed

  const drawScene = useCallback((fill, target, pouringActive) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const w = canvas.width
    const h = canvas.height
    const cx = w / 2

    ctx.clearRect(0, 0, w, h)

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h)
    bgGrad.addColorStop(0, '#E3F2FD')
    bgGrad.addColorStop(1, '#BBDEFB')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, w, h)

    // === FAUCET ===
    const faucetY = 50

    // Wall plate
    ctx.fillStyle = '#455A64'
    ctx.beginPath()
    ctx.roundRect(cx - 50, faucetY - 10, 100, 25, 6)
    ctx.fill()

    // Main pipe with metallic gradient
    const pipeGrad = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0)
    pipeGrad.addColorStop(0, '#78909C')
    pipeGrad.addColorStop(0.3, '#CFD8DC')
    pipeGrad.addColorStop(0.5, '#ECEFF1')
    pipeGrad.addColorStop(0.7, '#CFD8DC')
    pipeGrad.addColorStop(1, '#607D8B')
    ctx.fillStyle = pipeGrad
    ctx.beginPath()
    ctx.roundRect(cx - 15, faucetY + 10, 30, 80, 4)
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 2
    ctx.stroke()

    // Spout nozzle
    const nozzleGrad = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0)
    nozzleGrad.addColorStop(0, '#607D8B')
    nozzleGrad.addColorStop(0.5, '#90A4AE')
    nozzleGrad.addColorStop(1, '#546E7A')
    ctx.fillStyle = nozzleGrad
    ctx.beginPath()
    ctx.roundRect(cx - 12, faucetY + 85, 24, 30, [0, 0, 8, 8])
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 2
    ctx.stroke()

    // Handle base
    ctx.fillStyle = '#546E7A'
    ctx.beginPath()
    ctx.ellipse(cx + 45, faucetY + 45, 18, 10, 0, 0, Math.PI * 2)
    ctx.fill()

    // Handle lever
    ctx.save()
    ctx.translate(cx + 45, faucetY + 45)
    ctx.rotate(pouringActive ? -0.5 : 0.3)
    const handleGrad = ctx.createLinearGradient(-6, 0, 6, 0)
    if (pouringActive) {
      handleGrad.addColorStop(0, '#1E88E5')
      handleGrad.addColorStop(0.5, '#64B5F6')
      handleGrad.addColorStop(1, '#1976D2')
    } else {
      handleGrad.addColorStop(0, '#78909C')
      handleGrad.addColorStop(0.5, '#B0BEC5')
      handleGrad.addColorStop(1, '#607D8B')
    }
    ctx.fillStyle = handleGrad
    ctx.beginPath()
    ctx.roundRect(-8, -35, 16, 40, 6)
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()

    const nozzleY = faucetY + 115
    const glassY = h * 0.42
    const glassH = 240
    const glassW = 140
    const glassX = cx - glassW / 2
    const glassBottom = glassY + glassH
    const taper = 15

    // === GLASS with 3D effect ===
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.1)'
    ctx.beginPath()
    ctx.moveTo(glassX - taper + 8, glassY + 8)
    ctx.lineTo(glassX + 5, glassBottom + 5)
    ctx.lineTo(glassX + glassW - 5, glassBottom + 5)
    ctx.lineTo(glassX + glassW + taper - 8, glassY + 8)
    ctx.closePath()
    ctx.fill()

    // Glass body
    const glassGrad = ctx.createLinearGradient(glassX - taper, 0, glassX + glassW + taper, 0)
    glassGrad.addColorStop(0, 'rgba(255,255,255,0.6)')
    glassGrad.addColorStop(0.15, 'rgba(255,255,255,0.9)')
    glassGrad.addColorStop(0.5, 'rgba(240,248,255,0.85)')
    glassGrad.addColorStop(0.85, 'rgba(255,255,255,0.9)')
    glassGrad.addColorStop(1, 'rgba(220,230,240,0.6)')
    ctx.fillStyle = glassGrad
    ctx.beginPath()
    ctx.moveTo(glassX - taper, glassY)
    ctx.lineTo(glassX, glassBottom)
    ctx.lineTo(glassX + glassW, glassBottom)
    ctx.lineTo(glassX + glassW + taper, glassY)
    ctx.closePath()
    ctx.fill()

    // Glass rim highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(glassX - taper + 5, glassY + 2)
    ctx.lineTo(glassX + glassW + taper - 5, glassY + 2)
    ctx.stroke()

    // Glass outline
    ctx.strokeStyle = 'rgba(100,120,140,0.5)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(glassX - taper, glassY)
    ctx.lineTo(glassX, glassBottom)
    ctx.lineTo(glassX + glassW, glassBottom)
    ctx.lineTo(glassX + glassW + taper, glassY)
    ctx.closePath()
    ctx.stroke()

    // Left highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(glassX - taper + 12, glassY + 15)
    ctx.lineTo(glassX + 8, glassBottom - 15)
    ctx.stroke()

    // === WATER ===
    const waterH = (fill / 100) * glassH
    const waterY = glassBottom - waterH
    const waterTaper = taper * (1 - fill / 100)
    if (fill > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(glassX - taper + 3, glassY + 3)
      ctx.lineTo(glassX + 3, glassBottom - 2)
      ctx.lineTo(glassX + glassW - 3, glassBottom - 2)
      ctx.lineTo(glassX + glassW + taper - 3, glassY + 3)
      ctx.closePath()
      ctx.clip()

      // Water gradient
      const wg = ctx.createLinearGradient(0, waterY, 0, glassBottom)
      wg.addColorStop(0, 'rgba(79,195,247,0.85)')
      wg.addColorStop(0.5, 'rgba(41,182,246,0.9)')
      wg.addColorStop(1, 'rgba(3,155,229,0.95)')
      ctx.fillStyle = wg
      ctx.fillRect(glassX - taper - 5, waterY, glassW + taper * 2 + 10, waterH + 10)

      // Animated wave surface
      waveOffsetRef.current = (waveOffsetRef.current + (pouringActive ? 0.15 : 0.03)) % (Math.PI * 2)
      const waveAmp = pouringActive ? 6 : 2.5

      // Surface highlight
      const surfGrad = ctx.createLinearGradient(0, waterY - 5, 0, waterY + 20)
      surfGrad.addColorStop(0, 'rgba(179,229,252,0.95)')
      surfGrad.addColorStop(1, 'rgba(79,195,247,0.3)')
      ctx.fillStyle = surfGrad
      ctx.beginPath()
      ctx.moveTo(glassX - taper - 5, waterY + 15)
      for (let x = -taper - 5; x <= glassW + taper + 5; x += 3) {
        const wave = Math.sin(waveOffsetRef.current + x * 0.06) * waveAmp
          + Math.sin(waveOffsetRef.current * 1.3 + x * 0.1) * waveAmp * 0.3
        ctx.lineTo(glassX + x, waterY + wave)
      }
      ctx.lineTo(glassX + glassW + taper + 5, waterY + 15)
      ctx.closePath()
      ctx.fill()

      // Caustic light rays
      ctx.globalAlpha = 0.12
      for (let i = 0; i < 5; i++) {
        const rx = glassX + 20 + i * 25 + Math.sin(waveOffsetRef.current * 0.5 + i) * 10
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(rx, waterY + 15)
        ctx.quadraticCurveTo(rx - 5, waterY + 50, rx - 10, waterY + 80)
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      // Bubbles with gradient
      bubblesRef.current = bubblesRef.current.filter(b => b.alpha > 0.05 && b.y > waterY)
      bubblesRef.current.forEach(b => {
        b.y += b.vy
        b.x += Math.sin(Date.now() / 300 + b.x * 0.1) * 0.3
        b.alpha -= 0.008
        const bubGrad = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 0, b.x, b.y, b.r)
        bubGrad.addColorStop(0, `rgba(255,255,255,${b.alpha})`)
        bubGrad.addColorStop(0.7, `rgba(179,229,252,${b.alpha * 0.5})`)
        bubGrad.addColorStop(1, `rgba(79,195,247,${b.alpha * 0.2})`)
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
        ctx.fillStyle = bubGrad
        ctx.fill()
      })
      ctx.restore()
    }

    // === POUR STREAM ===
    if (pouringActive && fill < 100) {
      const streamLen = Math.max(0, waterY - nozzleY)
      const time = Date.now() / 40

      // Stream with gradient
      const streamGrad = ctx.createLinearGradient(0, nozzleY, 0, nozzleY + streamLen)
      streamGrad.addColorStop(0, 'rgba(79,195,247,0.9)')
      streamGrad.addColorStop(0.5, 'rgba(41,182,246,0.7)')
      streamGrad.addColorStop(1, 'rgba(79,195,247,0.4)')
      ctx.fillStyle = streamGrad
      ctx.beginPath()
      ctx.moveTo(cx - 7, nozzleY)
      for (let y = 0; y <= streamLen; y += 5) {
        const wobble = Math.sin(time + y * 0.03) * (3 + y * 0.01)
        const width = 7 + y * 0.02
        ctx.lineTo(cx - width + wobble, nozzleY + y)
      }
      for (let y = streamLen; y >= 0; y -= 5) {
        const wobble = Math.sin(time + y * 0.03) * (3 + y * 0.01)
        const width = 7 + y * 0.02
        ctx.lineTo(cx + width + wobble, nozzleY + y)
      }
      ctx.closePath()
      ctx.fill()

      // Stream highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx - 4, nozzleY + 5)
      ctx.lineTo(cx - 5, nozzleY + streamLen * 0.5)
      ctx.stroke()

      // Splash droplets
      if (fill < 98) {
        for (let i = 0; i < 4; i++) {
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.8
          const dist = 10 + Math.random() * 18
          const size = 2 + Math.random() * 3
          ctx.beginPath()
          ctx.arc(cx + Math.cos(angle) * dist, waterY + Math.sin(angle) * dist * 0.4, size, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(79,195,247,${0.4 + Math.random() * 0.4})`
          ctx.fill()
        }
      }

      // Spawn bubbles
      if (fill > 0 && Math.random() < 0.3) {
        bubblesRef.current.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: waterY + 8,
          r: 2.5 + Math.random() * 4,
          vy: -0.6 - Math.random() * 0.4,
          alpha: 0.85
        })
      }
    }

    // === TARGET LINE ===
    const targetY = glassBottom - (target / 100) * glassH
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 180)
    const targetTaper = taper * (1 - target / 100)

    // Glow effect
    ctx.shadowColor = '#EF5350'
    ctx.shadowBlur = 12 * pulse
    ctx.strokeStyle = `rgba(244,67,54,${0.6 + pulse * 0.4})`
    ctx.lineWidth = 3
    ctx.setLineDash([12, 6])
    ctx.beginPath()
    ctx.moveTo(glassX - targetTaper - 20, targetY)
    ctx.lineTo(glassX + glassW + targetTaper + 20, targetY)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.shadowBlur = 0

    // Arrows
    ctx.fillStyle = `rgba(244,67,54,${0.7 + pulse * 0.3})`
    ctx.beginPath()
    ctx.moveTo(glassX - targetTaper - 20, targetY)
    ctx.lineTo(glassX - targetTaper - 35, targetY - 8)
    ctx.lineTo(glassX - targetTaper - 35, targetY + 8)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(glassX + glassW + targetTaper + 20, targetY)
    ctx.lineTo(glassX + glassW + targetTaper + 35, targetY - 8)
    ctx.lineTo(glassX + glassW + targetTaper + 35, targetY + 8)
    ctx.closePath()
    ctx.fill()
  }, [])

  const animFrameRef = useRef(null)

  useEffect(() => {
    let running = true
    function loop() {
      if (!running) return
      drawScene(fillRef.current, targetPercent, pouring)
      animFrameRef.current = requestAnimationFrame(loop)
    }
    loop()
    return () => { running = false; cancelAnimationFrame(animFrameRef.current) }
  }, [targetPercent, pouring, drawScene])

  useEffect(() => {
    if (pouring && !roundDone) {
      intervalRef.current = setInterval(() => {
        const next = fillRef.current + fillSpeed
        if (next >= 100) {
          fillRef.current = 100
          setFillPercent(100)
          clearInterval(intervalRef.current)
          finishRound(100)
        } else {
          fillRef.current = next
          setFillPercent(next)
        }
      }, 16)
    }
    return () => clearInterval(intervalRef.current)
  }, [pouring, roundDone, fillSpeed])

  function finishRound(finalPercent) {
    clearInterval(intervalRef.current)
    setRoundDone(true)
    setPouring(false)
    const acc = Math.max(0, 100 - Math.abs(finalPercent - targetPercent) * 2.5)
    const rounded = Math.round(acc)
    setLastRoundAcc(rounded)
    setLastRoundMsg(getRoundMsg(rounded))
    setScores(prev => [...prev, rounded])
  }

  function nextRound() {
    const newScores = [...scores]
    if (round + 1 >= ROUNDS) {
      const avg = Math.round(newScores.reduce((a, b) => a + b, 0) / newScores.length)
      const v = getVerdict(avg)
      setFinalVerdict(v)
      const name = nameRef.current.trim() || 'anonymous_user'
      addEntry({ name, score: avg, tag: v.tag, tagColor: v.color })
      setGameOver(true)
    } else {
      setRound(r => r + 1)
      fillRef.current = 0
      bubblesRef.current = []
      setFillPercent(0)
      setRoundDone(false)
      setLastRoundAcc(null)
      setLastRoundMsg('')
    }
  }

  function handlePointerDown(e) {
    e.preventDefault()
    if (roundDone || gameOver) return
    setPouring(true)
    startPourSound()
  }

  function handlePointerUp(e) {
    e.preventDefault()
    if (roundDone || gameOver || !pouring) return
    clearInterval(intervalRef.current)
    setPouring(false)
    stopPourSound()
    finishRound(fillRef.current)
  }

  function handleReset() {
    fillRef.current = 0
    bubblesRef.current = []
    setRound(0)
    setFillPercent(0)
    setRoundDone(false)
    setGameOver(false)
    setScores([])
    setLastRoundAcc(null)
    setLastRoundMsg('')
    setFinalVerdict(null)
    setPouring(false)
  }

  const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0

  return (
    <>
      <style>{`
        .game-layout { display: flex; flex-direction: column; gap: 24px; width: 100%; }
        @media (min-width: 960px) {
          .game-layout { flex-direction: row; align-items: flex-start; }
          .col-play  { flex: 0 0 40%; width: 40%; }
          .col-score { flex: 0 0 20%; width: 20%; }
          .col-lb    { flex: 0 0 40%; width: 40%; }
        }
        .col-play {
          background: #fff; border: 3px solid #111; border-radius: 16px;
          box-shadow: 6px 6px 0 #111; padding: 20px;
          display: flex; flex-direction: column; align-items: center; gap: 16px;
          box-sizing: border-box;
        }
        .col-score { display: flex; flex-direction: column; gap: 12px; padding: 4px 0; box-sizing: border-box; }
        .col-lb    { display: flex; flex-direction: column; gap: 16px; padding: 4px 0; box-sizing: border-box; }

        .canvas-wrapper {
          width: 100%; aspect-ratio: 3 / 4;
          border: 3px solid #111; border-radius: 12px;
          background: #f5f5f5;
          overflow: hidden; touch-action: none; position: relative;
        }
        canvas { width: 100%; height: 100%; display: block; }

        .pour-btn {
          font-family: 'Archivo Black', sans-serif; font-size: 1rem;
          padding: 14px 40px; background: #74C0FC; color: #111;
          border: 3px solid #111; border-radius: 999px;
          box-shadow: 4px 4px 0 #111; cursor: pointer;
          transition: transform 0.1s, box-shadow 0.1s; user-select: none;
          -webkit-tap-highlight-color: transparent; touch-action: none;
        }
        .pour-btn.active { background: #4DABF7; transform: translateY(2px); box-shadow: 2px 2px 0 #111; }

        .round-pip {
          width: 12px; height: 12px; border-radius: 50%;
          border: 2px solid #111; transition: background 0.2s;
          flex-shrink: 0;
        }
        .level-badge {
          font-family: 'Archivo Black', sans-serif; font-size: 0.7rem;
          padding: 3px 10px; background: #f5f0e8; border: 2px solid #111;
          border-radius: 999px; white-space: nowrap;
        }
        .round-label {
          font-family: 'Archivo Black', sans-serif; font-size: 0.65rem;
          letter-spacing: 2px; text-transform: uppercase; color: #aaa;
        }
        .score-number {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(2.5rem, 5vw, 3.5rem);
          color: #111; line-height: 1; text-align: center;
        }
        .score-msg {
          font-family: 'Archivo Black', sans-serif; font-size: 0.82rem;
          color: #FF6B6B; text-transform: uppercase; letter-spacing: 1px; text-align: center;
          line-height: 1.4;
        }
        .score-tag {
          display: inline-block; font-family: 'Archivo Black', sans-serif;
          font-size: 0.65rem; padding: 4px 12px; border-radius: 999px;
          border: 2px solid #111; text-align: center; white-space: nowrap;
        }
        .round-row {
          font-family: 'DM Sans', sans-serif; font-size: 0.82rem;
          border: 2px solid #111; border-radius: 8px;
          padding: 7px 12px; display: flex; justify-content: space-between; align-items: center;
        }
        .score-block { animation: popIn 0.35s cubic-bezier(.34,1.56,.64,1); }
        .name-input {
          font-family: 'DM Sans', sans-serif; font-size: 0.85rem;
          padding: 7px 14px; border: 3px solid #111; border-radius: 999px;
          background: #f5f0e8; box-shadow: 3px 3px 0 #111;
          outline: none; width: 100%; text-align: center; color: #111; box-sizing: border-box;
        }
        .name-input:focus { box-shadow: 5px 5px 0 #111; }
        .btn {
          font-family: 'Archivo Black', sans-serif; font-size: 0.95rem;
          padding: 11px 20px; border: 3px solid #111; border-radius: 999px;
          cursor: pointer; box-shadow: 4px 4px 0 #111; width: 100%; text-align: center;
          transition: transform 0.15s, box-shadow 0.15s; background: none;
        }
        .btn:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .btn-yellow { background: #FFD93D; color: #111; }
        @keyframes popIn {
          from { transform: scale(0.75); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }
      `}</style>

      <Header title="Fill the Glass" description="5 rounds. Pour to the line. Don't overflow." showBack />

      <div className="page-layout">
        <div className="game-layout">

          {/* ── Col 1: Play ── */}
          <div className="col-play">

            {/* Name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%' }}>
              <label style={{ fontFamily: '"DM Sans", sans-serif', fontSize: '0.8rem', color: '#555', whiteSpace: 'nowrap', flexShrink: 0 }}>
                Your name
              </label>
              <input
                className="name-input" type="text" value={nameInput}
                onChange={e => { setNameInput(e.target.value); nameRef.current = e.target.value }}
                onBlur={() => {
                  const val = nameInput.trim() === '' ? 'anonymous_user' : nameInput.trim()
                  setNameInput(val); nameRef.current = val
                }}
                maxLength={20} placeholder="anonymous_user"
              />
            </div>

            {/* Round pips + level */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%' }}>
              <span className="round-label">Round</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                {LEVELS.map((_, i) => (
                  <div key={i} className="round-pip" style={{
                    background: i < scores.length ? '#6BCB77' : i === round && !gameOver ? '#74C0FC' : 'transparent'
                  }} />
                ))}
              </div>
              {!gameOver && <span className="level-badge">{currentLevel.label}</span>}
            </div>

            {/* Canvas */}
            <div className="canvas-wrapper">
              <canvas ref={canvasRef} width={600} height={800} />
            </div>

            {/* Pour button */}
            {!roundDone && !gameOver && (
              <button
                className={`pour-btn ${pouring ? 'active' : ''}`}
                onMouseDown={handlePointerDown}
                onMouseUp={handlePointerUp}
                onMouseLeave={handlePointerUp}
                onTouchStart={handlePointerDown}
                onTouchEnd={handlePointerUp}
              >
                {pouring ? '💧 POURING...' : '🫗 HOLD TO POUR'}
              </button>
            )}

            {roundDone && !gameOver && (
              <button className="btn btn-yellow" onClick={nextRound}>
                {round + 1 >= ROUNDS ? 'See Results →' : 'Next Round →'}
              </button>
            )}

            {gameOver && (
              <button className="btn btn-yellow" onClick={handleReset}>
                Play Again
              </button>
            )}
          </div>

          {/* ── Col 2: Score ── */}
          <div className="col-score">

            {/* Round result */}
            {roundDone && !gameOver && lastRoundAcc !== null && (
              <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <span className="round-label">Round {round + 1}</span>
                <div className="score-number">{lastRoundAcc}%</div>
                <div className="score-msg">{lastRoundMsg}</div>
              </div>
            )}

            {/* Final result */}
            {gameOver && finalVerdict && (
              <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
                <span className="round-label">Final Score</span>
                <div className="score-number">{avgScore}%</div>
                <span className="score-tag" style={{ background: finalVerdict.color }}>{finalVerdict.tag}</span>
                <div className="score-msg">{finalVerdict.msg}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', marginTop: '4px' }}>
                  {scores.map((s, i) => (
                    <div key={i} className="round-row" style={{
                      background: s >= 90 ? '#e6f9ec' : s >= 70 ? '#fff8e1' : '#fdecea'
                    }}>
                      <span style={{ color: '#555' }}>R{i + 1}</span>
                      <span style={{ fontWeight: 600 }}>{s}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* In-progress scores */}
            {!roundDone && !gameOver && scores.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span className="round-label">So far</span>
                {scores.map((s, i) => (
                  <div key={i} className="round-row" style={{
                    background: s >= 90 ? '#e6f9ec' : s >= 70 ? '#fff8e1' : '#fdecea'
                  }}>
                    <span style={{ color: '#555' }}>R{i + 1}</span>
                    <span style={{ fontWeight: 600 }}>{s}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Col 3: Leaderboard ── */}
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
