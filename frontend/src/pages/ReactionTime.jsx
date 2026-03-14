import { useState, useRef, useEffect } from 'react'
import Leaderboard from '../components/Leaderboard'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useLeaderboard } from '../hooks/useLeaderboard'

const ROUNDS = 3
const MIN_DELAY = 1000
const MAX_DELAY = 5000
const EARLY_PENALTY = 999

const verdicts = {
    godlike: { label: 'GODLIKE', msg: 'Are you even human?', color: '#FFD93D' },
    great: { label: 'LIGHTNING', msg: 'Extremely fast. Show off.', color: '#6BCB77' },
    decent: { label: 'NOT BAD', msg: 'Average human. Acceptable.', color: '#4ECDC4' },
    slow: { label: 'SLUGGISH', msg: 'Were you asleep?', color: '#FF9F43' },
    terrible: { label: 'ARE YOU OK?', msg: 'A sloth would beat you.', color: '#FF6B6B' },
}

function getVerdict(ms) {
    if (ms < 250) return verdicts.godlike
    if (ms < 300) return verdicts.great
    if (ms < 350) return verdicts.decent
    if (ms < 500) return verdicts.slow
    return verdicts.terrible
}

export default function ReactionTime() {
    const [phase, setPhase] = useState('idle')
    const [round, setRound] = useState(0)
    const [times, setTimes] = useState([])
    const [currentTime, setCurrentTime] = useState(null)
    const [earlyClick, setEarlyClick] = useState(false)
    const [shareMsg, setShareMsg] = useState('')
    const { leaderboard, addEntry, clearLeaderboard } = useLeaderboard('reactiontime_leaderboard', 10, true)
    const [nameInput, setNameInput] = useState('')
    const timerRef = useRef(null)
    const startRef = useRef(null)

    useEffect(() => {
        const stored = localStorage.getItem('brainrotter_username')
        if (stored) {
            setNameInput(stored)
        }
    }, [])

    function startRound() {
        setPhase('waiting')
        setCurrentTime(null)
        setEarlyClick(false)
        const delay = MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY)
        timerRef.current = setTimeout(() => {
            startRef.current = Date.now()
            setPhase('ready')
        }, delay)
    }

    function handleClick() {
        if (phase === 'idle' || phase === 'done') return

        if (phase === 'waiting') {
            clearTimeout(timerRef.current)
            setEarlyClick(true)
            const newTimes = [...times, EARLY_PENALTY]
            setTimes(newTimes)
            setCurrentTime(EARLY_PENALTY)
            const newRound = round + 1
            setRound(newRound)
            if (newRound >= ROUNDS) finalizeDone(newTimes)
            else setPhase('result')
            return
        }

        if (phase === 'ready') {
            const reaction = Date.now() - startRef.current
            const newTimes = [...times, reaction]
            setTimes(newTimes)
            setCurrentTime(reaction)
            const newRound = round + 1
            setRound(newRound)
            if (newRound >= ROUNDS) finalizeDone(newTimes)
            else setPhase('result')
        }
    }

    function finalizeDone(finalTimes) {
        const avg = Math.round(finalTimes.reduce((a, b) => a + b, 0) / finalTimes.length)
        const verdict = getVerdict(avg)
        const finalName = nameInput.trim() === '' ? 'anonymous_user' : nameInput.trim()
        const displayScore = avg >= EARLY_PENALTY ? '>999' : avg
        addEntry({ name: finalName, score: displayScore, tag: verdict.label, tagColor: verdict.color })
        setPhase('done')
    }

    function handleReset() {
        clearTimeout(timerRef.current)
        setPhase('idle')
        setRound(0)
        setTimes([])
        setCurrentTime(null)
        setEarlyClick(false)
        setShareMsg('')
    }

async function handleShare() {
  try {
    const padding = 32
    const width = 400
    const rowHeight = 44
    const headerHeight = 60
    const breakdownHeight = ROUNDS * rowHeight
    const footerHeight = 60
    const totalHeight = headerHeight + breakdownHeight + footerHeight + padding * 2

    const offscreen = document.createElement('canvas')
    offscreen.width = width
    offscreen.height = totalHeight
    const ctx = offscreen.getContext('2d')

    // Background
    ctx.fillStyle = '#f5f0e8'
    ctx.fillRect(0, 0, width, totalHeight)

    // Header bar
    ctx.fillStyle = '#111'
    ctx.fillRect(0, 0, width, headerHeight)

    // Title
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 20px Arial'
    ctx.textAlign = 'left'
    ctx.fillText('Reaction Time', padding, 28)

    // Avg score
    const avgDisplay = avg >= EARLY_PENALTY ? '>999ms' : `${avg}ms`
    ctx.fillStyle = verdict?.color || '#FFD93D'
    ctx.font = 'bold 20px Arial'
    ctx.textAlign = 'right'
    ctx.fillText(avgDisplay, width - padding, 28)

    // Verdict msg
    ctx.fillStyle = '#fff'
    ctx.font = '13px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(verdict?.msg?.toUpperCase() || '', width / 2, 50)

    // Round rows
    times.forEach((t, i) => {
      const rowY = headerHeight + padding / 2 + i * rowHeight
      const isEarly = t === EARLY_PENALTY

      // Row background
      ctx.fillStyle = isEarly ? '#FF6B6B22' : '#fff'
      ctx.fillRect(padding / 2, rowY, width - padding, rowHeight - 4)

      // Row border
      ctx.strokeStyle = '#ddd'
      ctx.lineWidth = 1.5
      ctx.strokeRect(padding / 2, rowY, width - padding, rowHeight - 4)

      // Round label
      ctx.fillStyle = '#111'
      ctx.font = 'bold 14px Arial'
      ctx.textAlign = 'left'
      ctx.fillText(`Round ${i + 1}`, padding, rowY + 24)

      // Score
      ctx.fillStyle = isEarly ? '#FF6B6B' : '#111'
      ctx.font = 'bold 14px Arial'
      ctx.textAlign = 'right'
      ctx.fillText(isEarly ? '>999ms' : `${t}ms`, width - padding, rowY + 24)
    })

    // Footer
    ctx.fillStyle = '#aaa'
    ctx.font = '12px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('brainrot — pick something pointless to do', width / 2, totalHeight - padding / 2)

    // Copy to clipboard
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

    const avg = times.length > 0
        ? Math.round(times.reduce((a, b) => a + b, 0) / times.length)
        : null
    const verdict = avg !== null ? getVerdict(avg) : null

    const buttonStyles = {
        idle: { bg: '#e0dbd0', label: 'Start', sublabel: 'Click to begin', cursor: 'pointer' },
        waiting: { bg: '#e0dbd0', label: '...', sublabel: 'Wait for green', cursor: 'default' },
        ready: { bg: '#40ff00', label: 'CLICK!', sublabel: 'NOW!', cursor: 'pointer' },
        result: { bg: earlyClick ? '#FF6B6B' : '#4ECDC4', label: earlyClick ? 'TOO EARLY' : `${currentTime}ms`, sublabel: earlyClick ? `+${EARLY_PENALTY}ms penalty` : 'Click for next round', cursor: 'pointer' },
        done: { bg: verdict?.color || '#FFD93D', label: verdict?.label, sublabel: `avg ${avg}ms`, cursor: 'default' },
    }

    const btn = buttonStyles[phase]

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
          .game-layout {
            flex-direction: row;
            align-items: flex-start;
          }
          .col-play  { flex: 0 0 40%; width: 40%; }
          .col-score { flex: 0 0 20%; width: 20%; }
          .col-lb    { flex: 0 0 40%; width: 40%; }
        }
        .col-play {
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 6px 6px 0 #111;
          padding: 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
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
        .big-btn {
          width: clamp(180px, 40vw, 260px);
          height: clamp(180px, 40vw, 260px);
          border-radius: 50%;
          border: 4px solid #111;
          box-shadow: 8px 8px 0 #111;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          transition: background 0.15s, transform 0.15s;
          user-select: none;
          -webkit-user-select: none;
          cursor: pointer;
        }
        .big-btn:active { transform: scale(0.96); }
        .round-pip {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          border: 2px solid #111;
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
        .btn-white  { background: #fff;    color: #111; }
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
        .score-number {
        font-family: 'Archivo Black', sans-serif;
        font-size: clamp(2rem, 4vw, 3rem);
        color: #111;
        line-height: 1;
        text-align: center;
        word-break: break-all;
        }
        .score-message {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.85rem;
          color: #FF6B6B;
          text-transform: uppercase;
          letter-spacing: 1px;
          text-align: center;
        }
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
                title="Reaction Time"
                description="3 rounds. Click when it turns green. Don't cheat."
                showBack
            />

            <div className="page-layout">
                <div className="game-layout">

                    {/* ── Column 1: Play ── */}
                    <div className="col-play">

                        {/* Name input */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%' }}>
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

                        {/* Round pips */}
                        <div style={{ display: 'flex', gap: '10px' }}>
                            {Array.from({ length: ROUNDS }).map((_, i) => (
                                <div key={i} className="round-pip" style={{
                                    background: i < times.length ? '#111' : 'transparent',
                                }} />
                            ))}
                        </div>

                        {/* Big button */}
                        <div
                            className="big-btn"
                            onClick={phase === 'idle' || phase === 'result' ? startRound : handleClick}
                            style={{ background: btn.bg, cursor: btn.cursor }}
                        >
                            <span style={{
                                fontFamily: '"Archivo Black", sans-serif',
                                fontSize: 'clamp(1.6rem, 5vw, 2.4rem)',
                                color: '#111',
                                letterSpacing: '-1px',
                                lineHeight: 1,
                                textAlign: 'center',
                                padding: '0 16px',
                            }}>
                                {btn.label}
                            </span>
                            <span style={{
                                fontFamily: '"DM Sans", sans-serif',
                                fontSize: 'clamp(0.75rem, 2.5vw, 0.95rem)',
                                color: '#333',
                                marginTop: '8px',
                                textAlign: 'center',
                                padding: '0 12px',
                            }}>
                                {btn.sublabel}
                            </span>
                        </div>

                    </div>

                    {/* ── Column 2: Score ── */}
                    {phase === 'done' && (
                        <div className="col-score">
                            <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div className="score-number">
                                    {avg >= EARLY_PENALTY ? '>999ms' : `${avg}ms`}
                                </div>
                                <div className="score-message">{verdict?.msg}</div>

                                {/* Per round breakdown */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    {times.map((t, i) => (
                                        <div key={i} style={{
                                            fontFamily: '"DM Sans", sans-serif',
                                            fontSize: '0.85rem',
                                            background: t === EARLY_PENALTY ? '#FF6B6B' : '#f5f0e8',
                                            border: '2px solid #111',
                                            borderRadius: '8px',
                                            padding: '6px 14px',
                                            color: '#111',
                                            textAlign: 'center',
                                        }}>
                                            Round {i + 1}: {t === EARLY_PENALTY ? 'EARLY (+999ms)' : `${t}ms`}
                                        </div>
                                    ))}
                                </div>

                                <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                                <button className="btn btn-dark" onClick={handleShare}>Share Score</button>
                                {shareMsg && <p className="feedback-text" style={{ color: '#6BCB77' }}>{shareMsg}</p>}
                            </div>
                        </div>
                    )}

                    {/* ── Column 3: Leaderboard ── */}
                    {leaderboard.length > 0 && (
                        <div className="col-lb">
                            <Leaderboard entries={leaderboard} scoreUnit="ms" onClear={clearLeaderboard} />
                        </div>
                    )}

                </div>

                <Footer />
            </div>
        </>
    )
}