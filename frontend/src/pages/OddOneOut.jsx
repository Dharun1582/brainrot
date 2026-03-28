import { useState, useRef, useEffect } from 'react'
import PersonalBestTable from '../components/PersonalBestTable'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { usePersonalBest } from '../hooks/usePersonalBest'
import { useScoreSync } from '../hooks/useScoreSync'
import { useAuth } from '../context/AuthContext'
import { fetchTagForScore } from '../api/games'
import { fetchOddOneOutRounds } from '../api/index'
import { shareWithLink } from '../lib/shareScore'

// ── Audio ──────────────────────────────────────────────────────────────────
let _audioCtx = null
function getAudioCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (_audioCtx.state === 'suspended') _audioCtx.resume()
  return _audioCtx
}

function playCorrect() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(600, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1)
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.15)
  } catch { /* unsupported */ }
}

function playWrong() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(320, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.35)
    gain.gain.setValueAtTime(0.22, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.35)
  } catch { /* unsupported */ }
}

function playTimeout() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(440, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.5)
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.5)
  } catch { /* unsupported */ }
}

// ── Haptics ────────────────────────────────────────────────────────────────
function hapticCorrect() { navigator.vibrate?.(30) }
function hapticWrong()   { navigator.vibrate?.([60, 30, 60]) }
function hapticTimeout() { navigator.vibrate?.([80, 40, 80, 40, 120]) }

const DIFF_CONFIG = {
  1: { grid: 3, timer: 6000, label: 'Easy'   },
  2: { grid: 3, timer: 5000, label: 'Medium' },
  3: { grid: 4, timer: 4000, label: 'Hard'   },
  4: { grid: 4, timer: 3000, label: 'Evil'   },
}

function getDifficulty(roundNum) {
  if (roundNum <= 3)  return 1
  if (roundNum <= 6)  return 2
  if (roundNum <= 10) return 3
  return 4
}

function buildGrid(main, odd, size) {
  const total    = size * size
  const oddIndex = Math.floor(Math.random() * total)
  return Array.from({ length: total }, (_, i) => ({
    emoji: i === oddIndex ? odd : main,
    isOdd: i === oddIndex,
  }))
}

function pickRound(allRounds, difficulty) {
  const pool = allRounds.filter(r => r.difficulty === difficulty)
  return pool[Math.floor(Math.random() * pool.length)] ?? allRounds[0]
}

export default function OddOneOut() {
  const { user, authFetch } = useAuth()
  const { submitScore }     = useScoreSync({ user, authFetch })
  const { entry: pbEntry, scoreUnit: pbScoreUnit, loading: pbLoading, refresh: refreshPb } =
    usePersonalBest('odd-one-out', { user, authFetch })

  const [phase, setPhase]                     = useState('idle')   // idle | playing | feedback | dead
  const [allRounds, setAllRounds]             = useState(null)
  const [roundsError, setRoundsError]         = useState(false)
  const [roundNum, setRoundNum]               = useState(1)
  const [score, setScore]                     = useState(0)
  const [grid, setGrid]                       = useState([])
  const [gridSize, setGridSize]               = useState(3)
  const [diffLabel, setDiffLabel]             = useState('Easy')
  const [feedback, setFeedback]               = useState(null)    // { index, correct } | null
  const [timeLeft, setTimeLeft]               = useState(1)       // 1 → 0
  const [resolvedVerdict, setResolvedVerdict] = useState(null)
  const [shareMsg, setShareMsg]               = useState('')

  const timerRef     = useRef(null)
  const timerStart   = useRef(null)
  const timerDur     = useRef(6000)
  const scoreRef     = useRef(0)
  const phaseRef     = useRef('idle')

  // Fetch rounds once on mount
  useEffect(() => {
    fetchOddOneOutRounds()
      .then(data => setAllRounds(data.rounds))
      .catch(() => setRoundsError(true))
  }, [])

  useEffect(() => () => clearInterval(timerRef.current), [])

  function launchRound(num, rounds) {
    const diff    = getDifficulty(num)
    const cfg     = DIFF_CONFIG[diff]
    const round   = pickRound(rounds, diff)
    const newGrid = buildGrid(round.main, round.odd, cfg.grid)

    setGridSize(cfg.grid)
    setDiffLabel(cfg.label)
    setGrid(newGrid)
    setFeedback(null)
    setTimeLeft(1)
    phaseRef.current = 'playing'
    setPhase('playing')

    timerDur.current   = cfg.timer
    timerStart.current = Date.now()
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      const elapsed   = Date.now() - timerStart.current
      const remaining = 1 - elapsed / timerDur.current
      if (remaining <= 0) {
        clearInterval(timerRef.current)
        setTimeLeft(0)
        phaseRef.current = 'feedback'
        setPhase('feedback')
        setFeedback({ index: -1, correct: false }) // timeout — no cell selected
        playTimeout()
        hapticTimeout()
        setTimeout(() => endGame(), 2000)
      } else {
        setTimeLeft(remaining)
      }
    }, 50)
  }

  function handleCellClick(cell, index) {
    if (phaseRef.current !== 'playing') return
    clearInterval(timerRef.current)
    phaseRef.current = 'feedback'
    setPhase('feedback')
    setFeedback({ index, correct: cell.isOdd })

    if (cell.isOdd) {
      playCorrect()
      hapticCorrect()
      scoreRef.current += 1
      setScore(scoreRef.current)
      setTimeout(() => {
        const next = roundNum + 1
        setRoundNum(next)
        launchRound(next, allRounds)
      }, 400)
    } else {
      playWrong()
      hapticWrong()
      setTimeout(() => endGame(), 2000)
    }
  }

  function endGame() {
    clearInterval(timerRef.current)
    phaseRef.current = 'dead'
    setPhase('dead')
    const finalScore = scoreRef.current
    fetchTagForScore('odd-one-out', finalScore)
      .then(({ tag, color, msg }) => {
        setResolvedVerdict({ label: tag, color, msg: msg ?? null })
        submitScore('odd-one-out', finalScore, tag).then(() => refreshPb())
      })
      .catch(() => {
        setResolvedVerdict({ label: '—', color: '#888', msg: null })
        submitScore('odd-one-out', finalScore, '—').then(() => refreshPb())
      })
  }

  function handleStart() {
    if (!allRounds) return
    scoreRef.current = 0
    setScore(0)
    setRoundNum(1)
    setResolvedVerdict(null)
    setShareMsg('')
    launchRound(1, allRounds)
  }

  function handleReset() {
    clearInterval(timerRef.current)
    phaseRef.current = 'idle'
    setPhase('idle')
    scoreRef.current = 0
    setScore(0)
    setRoundNum(1)
    setGrid([])
    setFeedback(null)
    setTimeLeft(1)
    setResolvedVerdict(null)
    setShareMsg('')
  }

  async function handleShare() {
    const username = (user?.userName || '').trim() || 'anonymous'
    const tag = resolvedVerdict?.label ?? '—'
    try {
      const text = `Odd One Out | @${username} | ${score} rounds | Tag: ${tag}`
      const result = await shareWithLink({ title: 'Odd One Out', text })
      if (result.message) setShareMsg(result.message)
    } catch {
      setShareMsg('Share failed — try a different browser.')
    }
  }

  const timerColor =
    timeLeft > 0.6 ? '#6BCB77' :
    timeLeft > 0.3 ? '#FFD93D' : '#FF6B6B'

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
        .round-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.9rem;
          color: #111;
        }
        .diff-badge {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 1px;
          padding: 3px 10px;
          border: 2px solid #111;
          border-radius: 999px;
          background: #f5f0e8;
        }
        .timer-track {
          width: 100%;
          height: 8px;
          background: #e8e3db;
          border-radius: 999px;
          overflow: hidden;
          border: 2px solid #111;
        }
        .timer-fill {
          height: 100%;
          border-radius: 999px;
          transition: width 0.05s linear, background 0.3s;
        }
        .emoji-grid {
          display: grid;
          gap: 10px;
          width: 100%;
        }
        .emoji-grid.g3 { grid-template-columns: repeat(3, 1fr); }
        .emoji-grid.g4 { grid-template-columns: repeat(4, 1fr); }
        .emoji-cell {
          aspect-ratio: 1;
          border: 3px solid #111;
          border-radius: 12px;
          box-shadow: 3px 3px 0 #111;
          background: #f5f0e8;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: clamp(1.4rem, 5vw, 2.4rem);
          transition: transform 0.1s, background 0.15s, box-shadow 0.1s;
          user-select: none;
          -webkit-user-select: none;
        }
        .emoji-cell:active { transform: scale(0.94); box-shadow: 1px 1px 0 #111; }
        .emoji-cell.g4-cell { font-size: clamp(1.1rem, 4vw, 1.9rem); border-radius: 10px; }
        .emoji-cell.correct  { background: #6BCB77; border-color: #111; }
        .emoji-cell.wrong    { background: #FF6B6B; border-color: #111; }
        .emoji-cell.revealed { background: #FFD93D; border-color: #111; }
        .idle-area {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
          padding: 32px 0;
        }
        .idle-emoji { font-size: 3.5rem; }
        .idle-hint {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          font-weight: 600;
          color: #888;
          text-transform: uppercase;
          letter-spacing: 1px;
          text-align: center;
        }
        .start-btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          padding: 14px 32px;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          background: #FFD93D;
          color: #111;
          box-shadow: 4px 4px 0 #111;
          transition: transform 0.15s, box-shadow 0.15s;
        }
        .start-btn:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .start-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: 4px 4px 0 #111; }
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
        title="Odd One Out"
        description="One emoji doesn't belong. It knows. You should too."
        showBack
      />

      <div className="page-layout">
        <div className="game-layout">

          {/* ── Column 1: Play ── */}
          <div className="col-play">

            {phase === 'idle' && (
              <div className="idle-area">
                <div className="idle-emoji">🔍</div>
                <p className="idle-hint">Spot the odd emoji before time runs out</p>
                <button
                  className="start-btn"
                  onClick={handleStart}
                  disabled={!allRounds && !roundsError}
                >
                  {roundsError ? 'Failed to load — try refreshing' : !allRounds ? 'Loading...' : 'Start'}
                </button>
              </div>
            )}

            {(phase === 'playing' || phase === 'feedback') && (
              <>
                <div className="round-header">
                  <span>Round {roundNum}</span>
                  <span className="diff-badge">{diffLabel}</span>
                  <span>{score} correct</span>
                </div>

                <div className="timer-track">
                  <div
                    className="timer-fill"
                    style={{ width: `${timeLeft * 100}%`, background: timerColor }}
                  />
                </div>

                <div className={`emoji-grid g${gridSize}`}>
                  {grid.map((cell, i) => {
                    let cls = `emoji-cell${gridSize === 4 ? ' g4-cell' : ''}`
                    if (phase === 'feedback') {
                      if (feedback && i === feedback.index) {
                        cls += feedback.correct ? ' correct' : ' wrong'
                      } else if (feedback && !feedback.correct && cell.isOdd) {
                        cls += ' revealed'
                      }
                    }
                    return (
                      <button
                        key={i}
                        className={cls}
                        onClick={() => handleCellClick(cell, i)}
                        disabled={phase === 'feedback'}
                      >
                        {cell.emoji}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {phase === 'dead' && (
              <div className="idle-area">
                <div className="idle-emoji">💀</div>
                <p className="idle-hint">You spotted {score} in a row</p>
                <button className="start-btn" onClick={handleStart}>Play Again</button>
              </div>
            )}
          </div>

          {/* ── Column 2: Score ── */}
          <div className="col-score">
            {phase === 'dead' && (
              <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="score-number">
                  {score}<span> rounds</span>
                </div>
                {verdict && (
                  <div className="score-label" style={{ background: verdict.color }}>
                    {verdict.label}
                  </div>
                )}
                {verdict?.msg && <div className="score-message">{verdict.msg}</div>}
                <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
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
