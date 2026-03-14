import { useState, useRef, useEffect } from 'react'
import PersonalBestTable from '../components/PersonalBestTable'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { usePersonalBest } from '../hooks/usePersonalBest'
import { useScoreSync } from '../hooks/useScoreSync'
import { useAuth } from '../context/AuthContext'
import { fetchTagForScore } from '../api/games'
import { shareWithLink } from '../lib/shareScore'

const ROUNDS = 3
const MIN_DELAY = 1000
const MAX_DELAY = 5000
const EARLY_PENALTY = 999

export default function ReactionTime() {
    const { user, authFetch } = useAuth()
    const { submitScore } = useScoreSync({ user, authFetch })
    const [phase, setPhase] = useState('idle')
    const [round, setRound] = useState(0)
    const [times, setTimes] = useState([])
    const [currentTime, setCurrentTime] = useState(null)
    const [earlyClick, setEarlyClick] = useState(false)
    const [shareMsg, setShareMsg] = useState('')
    const { entry: pbEntry, scoreUnit: pbScoreUnit, loading: pbLoading, refresh: refreshPb } = usePersonalBest('reaction-time', { user, authFetch })
    const timerRef = useRef(null)
    const startRef = useRef(null)
    const [resolvedVerdict, setResolvedVerdict] = useState(null)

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
        const displayScore = avg > 9999 ? '>9999' : avg >= EARLY_PENALTY ? '>999' : avg
        setPhase('done')
        fetchTagForScore('reaction-time', avg)
            .then(({ tag, color, msg }) => {
                setResolvedVerdict({ label: tag, color, msg: msg ?? null })
                submitScore('reaction-time', avg, tag).then(() => refreshPb())
            })
            .catch(() => {
                setResolvedVerdict({ label: '—', color: '#888', msg: null })
                submitScore('reaction-time', avg, '—').then(() => refreshPb())
            })
    }

    function handleReset() {
        clearTimeout(timerRef.current)
        setPhase('idle')
        setResolvedVerdict(null)
        setRound(0)
        setTimes([])
        setCurrentTime(null)
        setEarlyClick(false)
        setShareMsg('')
    }

    async function handleShare() {
      const avg = times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null
      const avgDisplay = avg == null ? '—' : avg > 9999 ? '>9999ms' : avg >= EARLY_PENALTY ? '>999ms' : `${avg}ms`
      const username = (user?.userName || '').trim() || 'anonymous'
      const tag = resolvedVerdict?.label ?? '—'
      try {
        const text = `Reaction Time | @${username} | Score: ${avgDisplay} | Tag: ${tag}`
        const result = await shareWithLink({ title: 'Reaction Time', text })
        if (result.message) setShareMsg(result.message)
      } catch {
        setShareMsg('Share failed — try a different browser.')
      }
    }

    const avg = times.length > 0
        ? Math.round(times.reduce((a, b) => a + b, 0) / times.length)
        : null
    const verdict = resolvedVerdict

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
        .score-number {
        font-family: 'Archivo Black', sans-serif;
        font-size: clamp(2rem, 4vw, 3rem);
        color: #111;
        line-height: 1;
        text-align: center;
        white-space: nowrap;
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

                    {/* ── Column 2: Score (always in DOM so layout matches other games) ── */}
                    <div className="col-score">
                        {phase === 'done' && (
                            <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div className="score-number">
                                    {avg > 9999 ? '>9999ms' : avg >= EARLY_PENALTY ? '>999ms' : `${avg}ms`}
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
                                            whiteSpace: 'nowrap',
                                        }}>
                                            Round {i + 1}: {t === EARLY_PENALTY ? 'EARLY (+999ms)' : t > 9999 ? '>9999ms' : `${t}ms`}
                                        </div>
                                    ))}
                                </div>

                                <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                                <button className="btn btn-dark" onClick={handleShare}>Share Score</button>
                                {shareMsg && <p className="feedback-text" style={{ color: '#6BCB77' }}>{shareMsg}</p>}
                            </div>
                        )}
                    </div>

                    {/* ── Column 3: Personal best ── */}
                    <div className="col-lb">
                        <PersonalBestTable entry={pbEntry} scoreUnit={pbScoreUnit || 'ms'} loading={pbLoading} />
                    </div>

                </div>

                <Footer />
            </div>
        </>
    )
}