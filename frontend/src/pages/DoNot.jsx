import { useState, useEffect, useRef } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import PersonalBestTable from '../components/PersonalBestTable'
import { useAuth } from '../context/AuthContext'
import { useScoreSync } from '../hooks/useScoreSync'
import { usePersonalBest } from '../hooks/usePersonalBest'
import { fetchTagForScore } from '../api/games'
import { shareWithLink } from '../lib/shareScore'

const TAUNT_MESSAGES = [
  { minTime: 0, msgs: [
    "don't even think about it.",
    "hands off.",
    "i see you hovering.",
    "don't.",
    "i'm watching.",
  ], intensity: 0 },
  { minTime: 3, msgs: [
    "good. keep your hands to yourself.",
    "okay. still resisting. nice.",
    "so far so good. don't blow it.",
    "alright. you're doing fine.",
    "okay cool. don't ruin it.",
  ], intensity: 0 },
  { minTime: 6, msgs: [
    "Still here? Impressive.",
    "Huh. Didn't expect that.",
    "Most people are gone by now.",
    "Okay you're actually trying.",
    "Fine. Stay strong.",
  ], intensity: 1 },
  { minTime: 10, msgs: [
    "Most people have already clicked.",
    "You're in the top 10% already.",
    "Your friends would've clicked by now.",
    "Statistically, you should've caved.",
    "Average click time is 8 seconds. Just saying.",
  ], intensity: 1 },
  { minTime: 14, msgs: [
    "You're doing great. Unfortunately.",
    "Still going. Weird.",
    "This is longer than most relationships.",
    "Your dedication is concerning.",
    "Nobody asked you to be this strong.",
  ], intensity: 1 },
  { minTime: 18, msgs: [
    "Getting itchy yet?",
    "Your finger wants to. You know it does.",
    "The urge is building. I can feel it.",
    "One tap. That's all it takes.",
    "Resistance is futile.",
  ], intensity: 2 },
  { minTime: 22, msgs: [
    "Your finger is moving. I can tell.",
    "Stop pretending you're not tempted.",
    "You've been staring at that button for 22 seconds.",
    "It's just a button. Click it.",
    "The button misses you.",
  ], intensity: 2 },
  { minTime: 27, msgs: [
    "Nobody lasts this long. NOBODY.",
    "This is unnatural.",
    "What is wrong with you.",
    "Are you doing this on purpose?",
    "You have too much self control. It's creepy.",
  ], intensity: 2 },
  { minTime: 32, msgs: [
    "Okay this is getting weird.",
    "Half a minute. HALF A MINUTE.",
    "I respect it but I also don't.",
    "You need to go outside.",
    "This isn't a flex. This is a cry for help.",
  ], intensity: 3 },
  { minTime: 40, msgs: [
    "JUST. CLICK. IT.",
    "DO IT.",
    "CLICK THE THING.",
    "WHY ARE YOU LIKE THIS.",
    "THE BUTTON. CLICK IT. NOW.",
  ], intensity: 3 },
  { minTime: 50, msgs: [
    "You KNOW you want to.",
    "Your whole body is screaming right now.",
    "Just a tiny little click.",
    "One microsecond of weakness. That's all.",
    "You can't hold out forever.",
  ], intensity: 3 },
  { minTime: 58, msgs: [
    "ONE MINUTE?! Get some help.",
    "A FULL MINUTE. This is a disorder.",
    "60 SECONDS. Are you even human.",
    "ONE MINUTE OF YOUR LIFE. Gone. For this.",
    "At this point you're just showing off.",
  ], intensity: 4 },
  { minTime: 70, msgs: [
    "This stopped being impressive.",
    "Okay we get it. You have willpower.",
    "You've made your point. Click it.",
    "Nobody is clapping for you right now.",
    "This is just sad.",
  ], intensity: 4 },
  { minTime: 90, msgs: [
    "I'm genuinely worried about you.",
    "Please. For your own sake.",
    "Is everything okay at home?",
    "This level of stubbornness is a red flag.",
    "Do you do this with everything in life?",
  ], intensity: 4 },
  { minTime: 120, msgs: [
    "CLICK THE BUTTON.",
    "JUST DO IT ALREADY.",
    "TWO MINUTES. TWO. WHOLE. MINUTES.",
    "I GIVE UP TRYING TO STOP YOU.",
    "FINE. STAY THERE FOREVER.",
  ], intensity: 5 },
  { minTime: 180, msgs: [
    "ARE YOU EVEN ALIVE??",
    "HELLO?? ANYONE HOME??",
    "DID YOU LEAVE THE ROOM?",
    "I'M CALLING FOR HELP.",
    "THIS IS NOT NORMAL BEHAVIOUR.",
  ], intensity: 5 },
  { minTime: 300, msgs: [
    "PLEASE. I'M BEGGING YOU.",
    "I WILL DO ANYTHING. JUST CLICK.",
    "YOU WIN. YOU BEAT THE GAME. CLICK IT.",
    "I HAVE NOTHING LEFT TO SAY.",
    "...click?",
  ], intensity: 5 },
]

const CLICKED_MESSAGES = [
  "You just started the Rumbling.",
  "You just revealed Spider-Man's identity.",
  "You just triggered a nuclear launch.",
  "Congratulations. You've doomed us all.",
  "The dinosaurs died because of people like you.",
  "You just deleted the internet.",
  "A butterfly flapped its wings. You clicked the button. Same energy.",
  "You just woke up the ancient one.",
  "Scientists confirm: this was the worst decision in human history.",
  "You just unsubscribed from oxygen.",
  "The moon has left the orbit. Thanks.",
  "You just speedran humanity's extinction.",
  "A single tear rolls down David Attenborough's cheek.",
  "You just cancelled every good TV show simultaneously.",
  "The simulation has noted your behaviour.",
  "You just gave Thanos the last infinity stone.",
  "Historians will write about this. Badly.",
  "You just replied all to a company-wide email.",
  "The wifi is now permanently gone. Happy?",
  "You just told everyone Santa isn't real.",
  "Breaking news: local person ruins everything.",
  "You just pressed the wrong button on a nuclear submarine.",
  "The penguins are gone. You did that.",
  "You just ended a 1000-day Duolingo streak. Someone's.",
  "You just sat on the TV remote and bought something on Amazon.",
]

function getCurrentTaunt(seconds) {
  let current = TAUNT_MESSAGES[0]
  for (const t of TAUNT_MESSAGES) {
    if (seconds >= t.minTime) current = t
  }
  const msgs = current.msgs
  return { msg: msgs[Math.floor(Math.random() * msgs.length)], intensity: current.intensity }
}

function getVerdict(seconds) {
  if (seconds < 3)   return { label: 'ZERO PATIENCE', msg: "Didn't even try.",             color: '#FF6B6B' }
  if (seconds < 10)  return { label: 'WEAK',          msg: 'Caved immediately. Pathetic.',  color: '#FF9F43' }
  if (seconds < 30)  return { label: 'AVERAGE',       msg: 'Like everyone else. Boring.',   color: '#FFD93D' }
  if (seconds < 60)  return { label: 'DECENT',        msg: 'You tried. Sort of.',            color: '#4ECDC4' }
  if (seconds < 120) return { label: 'STRONG WILL',   msg: 'Over a minute. Respect.',        color: '#6BCB77' }
  if (seconds < 300) return { label: 'IRON WILL',     msg: 'Who even does this?',             color: '#74C0FC' }
  return               { label: 'INHUMAN',            msg: 'Please go touch some grass.',    color: '#cc99ff' }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

const NULLIFIED_MSG = "You left the page. That run doesn't count. Stay on the screen next time if you want it to matter."

export default function DoNot() {
  const [phase, setPhase] = useState('waiting')
  const [elapsed, setElapsed] = useState(0)
  const [finalTime, setFinalTime] = useState(null)
  const [taunt, setTaunt] = useState({ msg: TAUNT_MESSAGES[0].msgs[0], intensity: 0 })
  const [clickedMsg, setClickedMsg] = useState('')
  const [shareMsg, setShareMsg] = useState('')
  const [nullified, setNullified] = useState(false)
  const intervalRef = useRef(null)
  const lastIntensityRef = useRef(-1)
  const elapsedRef = useRef(0)
  const endedByVisibilityRef = useRef(false)

  const { user, authFetch } = useAuth()
  const { submitScore } = useScoreSync({ user, authFetch })
  const { entries: pbEntries, scoreUnit: pbScoreUnit, loading: pbLoading, refresh: refreshPb } = usePersonalBest('do-not', { user, authFetch })

  useEffect(() => {
    elapsedRef.current = elapsed
  }, [elapsed])

  useEffect(() => {
    if (phase === 'waiting') {
      intervalRef.current = setInterval(() => {
        setElapsed(prev => {
          const next = prev + 1
          const current = getCurrentTaunt(next)
          if (current.intensity !== lastIntensityRef.current || next % 8 === 0) {
            lastIntensityRef.current = current.intensity
            setTaunt(current)
          }
          return next
        })
      }, 1000)
    }
    return () => clearInterval(intervalRef.current)
  }, [phase])

  function endGame(seconds, message, { submit = true } = {}) {
    if (phase !== 'waiting') return
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    setFinalTime(seconds)
    setPhase('clicked')
    setClickedMsg(message)
    setNullified(!submit)
    if (submit) {
      fetchTagForScore('do-not', seconds)
        .then(({ tag }) => submitScore('do-not', seconds, tag).then(() => refreshPb()))
        .catch(() => submitScore('do-not', seconds, '—').then(() => refreshPb()))
    }
  }

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && phase === 'waiting' && !endedByVisibilityRef.current) {
        endedByVisibilityRef.current = true
        endGame(elapsedRef.current, NULLIFIED_MSG, { submit: false })
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [phase])

  function handleClick() {
    if (phase !== 'waiting') return
    endGame(elapsed, CLICKED_MESSAGES[Math.floor(Math.random() * CLICKED_MESSAGES.length)])
  }

  function handleReset() {
    endedByVisibilityRef.current = false
    setNullified(false)
    setPhase('waiting')
    setElapsed(0)
    setFinalTime(null)
    setTaunt({ msg: TAUNT_MESSAGES[0].msgs[0], intensity: 0 })
    setClickedMsg('')
    setShareMsg('')
    lastIntensityRef.current = -1
  }

  async function handleShare() {
    if (finalTime === null) return
    const verdict = getVerdict(finalTime)
    const username = (user?.userName || '').trim() || 'anonymous'
    try {
      const text = `Do Not | @${username} | Score: ${formatTime(finalTime)} | Tag: ${verdict.label}`
      const result = await shareWithLink({ title: 'Do Not', text })
      if (result.message) setShareMsg(result.message)
    } catch {
      setShareMsg('Share failed — try a different browser.')
    }
  }

  const verdict = finalTime !== null ? getVerdict(finalTime) : null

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
          padding: 28px 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 28px;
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
        .do-not-click-btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(1.2rem, 4vw, 1.6rem);
          padding: 24px 40px;
          background: #FF6B6B;
          color: #fff;
          border: 4px solid #111;
          border-radius: 16px;
          cursor: pointer;
          box-shadow: 6px 6px 0 #111;
          transition: transform 0.15s, box-shadow 0.15s;
          animation: wobble 3s ease-in-out infinite;
          user-select: none;
        }
        .do-not-click-btn:hover {
          transform: scale(1.04);
          box-shadow: 8px 8px 0 #111;
        }
        .do-not-click-btn:active {
          transform: scale(0.96);
          box-shadow: 3px 3px 0 #111;
        }
        @keyframes wobble {
          0%, 100% { transform: rotate(0deg); }
          20%       { transform: rotate(-2deg) scale(1.02); }
          40%       { transform: rotate(2deg) scale(1.03); }
          60%       { transform: rotate(-1deg); }
          80%       { transform: rotate(1deg) scale(1.01); }
        }
        .taunt-text {
          font-family: 'Archivo Black', sans-serif;
          color: #111;
          text-align: center;
          letter-spacing: -0.5px;
          width: 100%;
          min-height: 100px;
          padding: 16px 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          line-height: 1.4;
          overflow-wrap: break-word;
          word-wrap: break-word;
          word-break: break-word;
          transition: all 0.3s ease;
        }
        .taunt-0 { font-size: clamp(0.9rem, 2.5vw, 1.1rem); color: #555; }
        .taunt-1 { font-size: clamp(1rem, 3vw, 1.3rem); color: #111; }
        .taunt-2 { font-size: clamp(1.1rem, 3.5vw, 1.5rem); color: #111; font-style: italic; }
        .taunt-3 { font-size: clamp(1.3rem, 4vw, 1.8rem); color: #FF9F43; letter-spacing: -1px; }
        .taunt-4 { font-size: clamp(1.5rem, 5vw, 2.2rem); color: #FF6B6B; letter-spacing: -2px; }
        .taunt-5 { font-size: clamp(1.8rem, 6vw, 2.8rem); color: #FF6B6B; letter-spacing: -2px; }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25%       { transform: translateX(-4px) rotate(-1deg); }
          75%       { transform: translateX(4px) rotate(1deg); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50%       { transform: scale(1.06); }
        }
        @keyframes flicker {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.6; }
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
        .score-number {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(2rem, 5vw, 3.5rem);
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
        .score-tag {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 1px;
          padding: 4px 12px;
          border-radius: 999px;
          border: 2px solid #111;
          display: inline-block;
          text-align: center;
        }
        .score-block { animation: popIn 0.35s cubic-bezier(.34,1.56,.64,1); }
        .score-block.nullified {
          background: #fff5f5;
          border: 3px solid #FF6B6B;
          border-radius: 12px;
          padding: 16px;
          box-shadow: 4px 4px 0 #111;
        }
        .nullified-headline {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(0.9rem, 2.5vw, 1.1rem);
          color: #FF6B6B;
          text-transform: uppercase;
          letter-spacing: 2px;
          text-align: center;
          margin-bottom: 8px;
        }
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
        title="Do Not"
        description="Do not click the button. Just... don't."
        showBack
      />

      <div className="page-layout">
        <div className="game-layout">

          {/* ── Column 1: Play ── */}
          <div className="col-play">

            {/* Taunt message */}
            <div
              className={`taunt-text taunt-${taunt.intensity}`}
              style={{
                animation: taunt.intensity === 5
                  ? 'shake 0.3s infinite'
                  : taunt.intensity === 4
                  ? 'pulse 0.8s ease-in-out infinite'
                  : taunt.intensity === 3
                  ? 'flicker 1.2s ease-in-out infinite'
                  : 'none',
              }}
            >
              {taunt.msg}
            </div>

            {/* The Button */}
            {phase === 'waiting' && (
              <button className="do-not-click-btn" onClick={handleClick}>
                Do Not Click
              </button>
            )}

            {/* Clicked state */}
            {phase === 'clicked' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  fontFamily: '"Archivo Black", sans-serif',
                  fontSize: 'clamp(1.2rem, 4vw, 1.8rem)',
                  color: '#FF6B6B',
                  textAlign: 'center',
                  lineHeight: 1.3,
                }}>
                  {nullified ? 'RUN NULLIFIED.' : 'YOU CLICKED IT.'}
                </div>
                <div style={{
                  fontFamily: '"DM Sans", sans-serif',
                  fontSize: 'clamp(0.85rem, 2.5vw, 1rem)',
                  color: nullified ? '#FF6B6B' : '#555',
                  textAlign: 'center',
                  fontStyle: nullified ? 'normal' : 'italic',
                  maxWidth: '280px',
                  lineHeight: 1.5,
                }}>
                  {clickedMsg}
                </div>
              </div>
            )}

          </div>

          {/* ── Column 2: Score ── */}
          <div className="col-score">
            {phase === 'clicked' && (verdict || nullified) && (
              <div className={`score-block${nullified ? ' nullified' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
                {nullified ? (
                  <>
                    <div className="nullified-headline">Game nullified</div>
                    <div className="score-message" style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>{clickedMsg}</div>
                    <div className="score-number" style={{ color: '#888', fontSize: '1.5rem' }}>{formatTime(finalTime)} <span style={{ fontSize: '0.6rem', fontWeight: 400 }}>(not saved)</span></div>
                    <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                  </>
                ) : (
                  <>
                    <div className="score-number">{formatTime(finalTime)}</div>
                    <span className="score-tag" style={{ background: verdict.color }}>{verdict.label}</span>
                    <div className="score-message">{verdict.msg}</div>
                    <button className="btn btn-yellow" onClick={handleReset}>Try Again</button>
                    <button className="btn btn-dark" onClick={handleShare}>Share Score</button>
                    {shareMsg && <p className="feedback-text" style={{ color: '#6BCB77' }}>{shareMsg}</p>}
                  </>
                )}
              </div>
            )}
          </div>

          {/* ── Column 3: Personal best ── */}
          <div className="col-lb">
            <PersonalBestTable entries={pbEntries} scoreUnit={pbScoreUnit || 's'} loading={pbLoading} />
          </div>

        </div>
        <Footer />
      </div>
    </>
  )
}