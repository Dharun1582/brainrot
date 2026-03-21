import { useState, useRef, useEffect } from 'react'
import PersonalBestTable from '../components/PersonalBestTable'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { usePersonalBest } from '../hooks/usePersonalBest'
import { useScoreSync } from '../hooks/useScoreSync'
import { useAuth } from '../context/AuthContext'
import { fetchTagForScore } from '../api/games'
import { fetchTypeRightSentence } from '../api/index'
import { shareWithLink } from '../lib/shareScore'

const FALLBACK = 'the quick brown fox jumps over the lazy dog'

// ── Audio ──────────────────────────────────────────────────────────────────
let _audioCtx = null
function getAudioCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (_audioCtx.state === 'suspended') _audioCtx.resume()
  return _audioCtx
}

function playTick() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'square'
    osc.frequency.setValueAtTime(900, ctx.currentTime)
    gain.gain.setValueAtTime(0.04, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.04)
  } catch { /* unsupported */ }
}

function playError() {
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(160, ctx.currentTime)
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.12)
  } catch { /* unsupported */ }
}

function playComplete() {
  try {
    const ctx   = getAudioCtx()
    const notes = [523, 659, 784, 1047] // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'sine'
      const t = ctx.currentTime + i * 0.09
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.18, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
      osc.start(t); osc.stop(t + 0.2)
    })
  } catch { /* unsupported */ }
}

function hapticError()    { navigator.vibrate?.(35) }
function hapticComplete() { navigator.vibrate?.([40, 20, 40, 20, 80]) }

export default function TypeRight() {
  const { user, authFetch } = useAuth()
  const { submitScore } = useScoreSync({ user, authFetch })
  const { entry: pbEntry, scoreUnit: pbScoreUnit, loading: pbLoading, refresh: refreshPb } =
    usePersonalBest('type-right', { user, authFetch })

  const [phase, setPhase] = useState('idle') // idle | typing | done
  const [sentence, setSentence] = useState('')
  const [sentenceLoading, setSentenceLoading] = useState(true)
  const [typed, setTyped] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [wpm, setWpm] = useState(null)
  const [resolvedVerdict, setResolvedVerdict] = useState(null)
  const [shareMsg, setShareMsg] = useState('')

  const inputRef = useRef(null)
  const timerRef = useRef(null)
  const startTimeRef = useRef(null)

  async function loadSentence() {
    setSentenceLoading(true)
    try {
      const data = await fetchTypeRightSentence()
      setSentence(data.sentence)
    } catch {
      setSentence(FALLBACK)
    } finally {
      setSentenceLoading(false)
    }
  }

  useEffect(() => {
    loadSentence()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sentenceLoading) inputRef.current?.focus()
  }, [sentenceLoading])

  useEffect(() => () => clearInterval(timerRef.current), [])

  function handleInput(e) {
    if (phase === 'done' || sentenceLoading) return
    const value = e.target.value

    if (value.length > sentence.length) return

    if (!startTimeRef.current && value.length > 0) {
      const now = Date.now()
      startTimeRef.current = now
      setPhase('typing')
      timerRef.current = setInterval(() => setElapsed(Date.now() - now), 100)
    }

    // Per-keystroke feedback (new character only, not deletion)
    if (value.length > typed.length) {
      const idx = value.length - 1
      if (value[idx] === sentence[idx]) {
        playTick()
      } else {
        playError()
        hapticError()
      }
    }

    setTyped(value)

    if (value === sentence) {
      playComplete()
      hapticComplete()
      clearInterval(timerRef.current)
      const totalMs = Date.now() - startTimeRef.current
      const calcWpm = Math.max(1, Math.round((sentence.length / 5) / (totalMs / 60000)))
      setWpm(calcWpm)
      setElapsed(totalMs)
      setPhase('done')

      fetchTagForScore('type-right', calcWpm)
        .then(({ tag, color, msg }) => {
          setResolvedVerdict({ label: tag, color, msg: msg ?? null })
          submitScore('type-right', calcWpm, tag).then(() => refreshPb())
        })
        .catch(() => {
          setResolvedVerdict({ label: '—', color: '#888', msg: null })
          submitScore('type-right', calcWpm, '—').then(() => refreshPb())
        })
    }
  }

  function handleReset() {
    clearInterval(timerRef.current)
    startTimeRef.current = null
    setTyped('')
    setElapsed(0)
    setWpm(null)
    setPhase('idle')
    setResolvedVerdict(null)
    setShareMsg('')
    loadSentence().then(() => setTimeout(() => inputRef.current?.focus(), 50))
  }

  async function handleShare() {
    const username = (user?.userName || '').trim() || 'anonymous'
    const tag = resolvedVerdict?.label ?? '—'
    try {
      const text = `Type Right | @${username} | ${wpm} WPM | Tag: ${tag}`
      const result = await shareWithLink({ title: 'Type Right', text })
      if (result.message) setShareMsg(result.message)
    } catch {
      setShareMsg('Share failed — try a different browser.')
    }
  }

  const liveWpm =
    phase === 'typing' && elapsed > 500
      ? Math.round((typed.length / 5) / (elapsed / 60000))
      : 0

  const chars = sentence.split('').map((char, i) => {
    if (i < typed.length) return { char, status: typed[i] === char ? 'correct' : 'wrong' }
    if (i === typed.length && phase !== 'done') return { char, status: 'cursor' }
    return { char, status: 'untyped' }
  })

  const verdict = resolvedVerdict

  const hasErrors = typed.length > 0 && chars.some(c => c.status === 'wrong')
  const promptLabel =
    phase === 'idle' ? 'click the field below and start typing' :
    phase === 'done' ? 'done!' :
    hasErrors ? 'fix the red characters to finish' :
    'keep going...'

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
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 20px;
          box-sizing: border-box;
          cursor: text;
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
        .prompt-label {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.75rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: #888;
        }
        .sentence-display {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(1.1rem, 2.2vw, 1.4rem);
          line-height: 2;
          word-break: break-word;
          padding: 16px;
          background: #f5f0e8;
          border: 2px solid #ddd;
          border-radius: 12px;
          min-height: 96px;
        }
        .char-untyped { color: #555; font-style: italic; }
        .char-correct { color: #6BCB77; font-style: normal; }
        .char-wrong   { color: #FF6B6B; text-decoration: underline wavy; }
        .char-cursor  { color: #111; border-bottom: 3px solid #111; background: rgba(255,217,61,0.4); }
        .type-input {
          width: 100%;
          padding: 12px 16px;
          font-family: 'DM Sans', sans-serif;
          font-size: 1rem;
          border: 3px solid #111;
          border-radius: 12px;
          background: #fff;
          box-shadow: 4px 4px 0 #111;
          outline: none;
          transition: box-shadow 0.15s;
        }
        .type-input:focus { box-shadow: 6px 6px 0 #111; }
        .type-input:disabled { background: #f5f0e8; color: #999; cursor: default; }
        .live-stats {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          color: #111;
          transition: opacity 0.2s;
        }
        .live-stats .stat-dim {
          color: #888;
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .live-timer {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(2.4rem, 5vw, 3.2rem);
          color: #111;
          line-height: 1;
          letter-spacing: -1px;
        }
        .live-timer .timer-unit {
          font-size: 1rem;
          color: #888;
          letter-spacing: 0;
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
        .stat-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          color: #111;
          background: #f5f0e8;
          border: 2px solid #ddd;
          border-radius: 8px;
          padding: 6px 12px;
        }
        .stat-row span:last-child { font-weight: 700; }
        .feedback-text {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          font-weight: 600;
          text-align: center;
          color: #6BCB77;
        }
        .loading-sentence {
          color: #bbb;
          font-style: italic;
          font-family: 'DM Sans', sans-serif;
          font-size: 1rem;
        }
      `}</style>

      <Header
        title="Type Right"
        description="Your keyboard thinks it knows you. Prove it right."
        showBack
      />

      <div className="page-layout">
        <div className="game-layout">

          {/* ── Column 1: Play ── */}
          <div className="col-play" onClick={() => inputRef.current?.focus()}>
            <p className="prompt-label">{sentenceLoading ? 'loading...' : promptLabel}</p>

            <div className="sentence-display" aria-label="Sentence to type">
              {sentenceLoading
                ? <span className="loading-sentence">fetching your sentence...</span>
                : chars.map(({ char, status }, i) => (
                    <span key={i} className={`char-${status}`}>{char}</span>
                  ))
              }
            </div>

            <input
              ref={inputRef}
              type="text"
              value={typed}
              onChange={handleInput}
              onPaste={(e) => e.preventDefault()}
              disabled={phase === 'done' || sentenceLoading}
              placeholder={phase === 'idle' && !sentenceLoading ? 'Start typing here...' : undefined}
              className="type-input"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
            />

            <div className="live-stats" style={{ opacity: phase === 'idle' ? 0.3 : 1 }}>
              <div className="live-timer">
                {(elapsed / 1000).toFixed(1)}<span className="timer-unit"> sec</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span>{phase === 'done' ? wpm : liveWpm}</span>{' '}
                <span className="stat-dim">WPM</span>
              </div>
            </div>
          </div>

          {/* ── Column 2: Score ── */}
          <div className="col-score">
            {phase === 'done' && (
              <div className="score-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="score-number">
                  {wpm}<span> WPM</span>
                </div>
                {verdict && (
                  <div className="score-label" style={{ background: verdict.color }}>
                    {verdict.label}
                  </div>
                )}
                {verdict?.msg && <div className="score-message">{verdict.msg}</div>}
                <div className="stat-row">
                  <span>Time</span>
                  <span>{(elapsed / 1000).toFixed(2)}s</span>
                </div>
                <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                <button className="btn btn-dark" onClick={handleShare}>Share Score</button>
                {shareMsg && <p className="feedback-text">{shareMsg}</p>}
              </div>
            )}
          </div>

          {/* ── Column 3: Personal Best ── */}
          <div className="col-lb">
            <PersonalBestTable entry={pbEntry} scoreUnit={pbScoreUnit || 'wpm'} loading={pbLoading} />
          </div>

        </div>
        <Footer />
      </div>
    </>
  )
}
