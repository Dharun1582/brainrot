import { useState, useEffect, useRef } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { shareWithLink } from '../lib/shareScore'

const BUTTON_TAUNTS = [
  "you sure?",
  "think twice.",
  "don't.",
  "last chance.",
  "you'll regret this.",
  "seriously don't.",
  "i'm warning you.",
  "okay fine. your loss.",
  "don't say i didn't warn you.",
  "this is a terrible idea.",
]

const ROAST_POOL = [
  // Slot 0 — the reveal (always the same)
  [{ text: "YOU 🫵", size: 'clamp(4rem, 15vw, 8rem)', color: '#FF6B6B' }],

  // Slot 1 — confirmation
  [
    { text: "Yes. You.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Yep. You.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Correct. You.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Oh yes. Definitely you.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Unfortunately. You.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
  ],

  // Slot 2 — the punchline setup
  [
    { text: "The joke.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "The punchline.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "The answer.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "The century's greatest joke.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "What everyone's been laughing at.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
  ],

  // Slot 3 — the punchline delivery
  [
    { text: "Has always been you.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "Is literally just you existing.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "Was you. This whole time.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "Is you. It was always you.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "Walks, talks, and looks like you.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
  ],

  // Slot 4 — the button observation
  [
    { text: "You chased a button that was running away from you.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "The button literally tried to escape and you hunted it down.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "A button. A BUTTON was trying to get away from you.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "You spent real seconds of your life chasing a button.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "Even the button knew. It tried to warn you.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
  ],

  // Slot 5 — escalation
  [
    { text: "And you CHASED it.", size: 'clamp(1.3rem, 4vw, 2rem)', color: '#FF9F43' },
    { text: "And you CAUGHT it.", size: 'clamp(1.3rem, 4vw, 2rem)', color: '#FF9F43' },
    { text: "And you clicked it ANYWAY.", size: 'clamp(1.3rem, 4vw, 2rem)', color: '#FF9F43' },
    { text: "You didn't even hesitate.", size: 'clamp(1.3rem, 4vw, 2rem)', color: '#FF9F43' },
    { text: "Relentlessly. Fearlessly. Stupidly.", size: 'clamp(1.3rem, 4vw, 2rem)', color: '#FF9F43' },
  ],

  // Slot 6 — rhetorical question
  [
    { text: "Is this who you want to be?", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#111' },
    { text: "Was this your plan all along?", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#111' },
    { text: "Is this what you do with your free time?", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#111' },
    { text: "Do you do this at work too?", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#111' },
    { text: "What were you expecting exactly?", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#111' },
  ],

  // Slot 7 — the pause
  [
    { text: "Incredible.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Remarkable.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Breathtaking.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Astonishing.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
    { text: "Unbelievable.", size: 'clamp(1.5rem, 5vw, 2.5rem)', color: '#111' },
  ],

  // Slot 8 — existential
  [
    { text: "Out of 8 billion people on this planet.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "Of all the things you could be doing right now.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "In the grand timeline of human civilisation.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "With all the knowledge humanity has accumulated.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
    { text: "After everything your ancestors went through.", size: 'clamp(0.9rem, 2.5vw, 1.2rem)', color: '#555' },
  ],

  // Slot 9 — the kicker
  [
    { text: "It had to be you.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "You are the chosen one.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "You still clicked the button.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "You are here chasing a button.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "You are the punchline.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
  ],

  // Slot 10 — fake sympathy
  [
    { text: "And honestly? We respect it.", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#6BCB77' },
    { text: "And that's kind of beautiful.", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#6BCB77' },
    { text: "And we wouldn't have it any other way.", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#6BCB77' },
    { text: "And nobody can take that from you.", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#6BCB77' },
    { text: "And somehow that makes you legendary.", size: 'clamp(1.2rem, 3.5vw, 1.8rem)', color: '#6BCB77' },
  ],

  // Slot 11 — the closer
  [
    { text: "Truly. Historically. You.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "A legend. The wrong kind.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "One of a kind. Sadly.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "Peak comedy. You are it.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
    { text: "The joke writes itself. Because it's you.", size: 'clamp(1.8rem, 6vw, 3rem)', color: '#FF6B6B' },
  ],

  // Slot 12 — bonus absurd one liner
  [
    { text: "Your wifi provider is disappointed in you.", size: 'clamp(0.9rem, 2.5vw, 1.1rem)', color: '#aaa' },
    { text: "Somewhere, a philosopher is crying.", size: 'clamp(0.9rem, 2.5vw, 1.1rem)', color: '#aaa' },
    { text: "This moment will not appear on your CV.", size: 'clamp(0.9rem, 2.5vw, 1.1rem)', color: '#aaa' },
    { text: "Your ancestors did not survive for this.", size: 'clamp(0.9rem, 2.5vw, 1.1rem)', color: '#aaa' },
    { text: "The button has filed a restraining order.", size: 'clamp(0.9rem, 2.5vw, 1.1rem)', color: '#aaa' },
  ],
]

const DELAYS = [0, 1500, 3000, 4500, 6500, 8000, 9500, 11000, 12500, 14000, 15500, 17000, 18500]

function getRandomRoasts() {
  return ROAST_POOL.map((pool, i) => ({
    ...pool[Math.floor(Math.random() * pool.length)],
    delay: DELAYS[i],
  }))
}

const SHARE_TEXT = "I found out what the biggest joke of the century is. You have to see this. (You really do.)"

export default function BiggestJoke() {
  const [phase, setPhase] = useState('pre')
  const [btnTaunt, setBtnTaunt] = useState(BUTTON_TAUNTS[0])
  const [btnPos, setBtnPos] = useState({ x: 0, y: 0 })
  const [visibleRoasts, setVisibleRoasts] = useState([])
  const [shareMsg, setShareMsg] = useState('')
  const containerRef = useRef(null)
  const btnRef = useRef(null)
  const tauntIntervalRef = useRef(null)
  const roastTimersRef = useRef([])
  const roastsRef = useRef([])
  const posInitialized = useRef(false)
  const bottomRef = useRef(null)
const fahhhAudioRef = useRef(null)

useEffect(() => {
  fahhhAudioRef.current = new Audio('/sounds/fahhh.mp3')
  fahhhAudioRef.current.volume = 0.5
}, [])
  useEffect(() => {
  if (bottomRef.current) {
    bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }
}, [visibleRoasts])

  // Rotate taunts
  useEffect(() => {
    if (phase !== 'pre') return
    tauntIntervalRef.current = setInterval(() => {
      setBtnTaunt(BUTTON_TAUNTS[Math.floor(Math.random() * BUTTON_TAUNTS.length)])
    }, 2000)
    return () => clearInterval(tauntIntervalRef.current)
  }, [phase])

  // Run away on mouse move
  function handleMouseMove(e) {
    if (phase !== 'pre' || !containerRef.current || !btnRef.current) return

    const container = containerRef.current.getBoundingClientRect()
    const btn = btnRef.current.getBoundingClientRect()

    const mouseX = e.clientX - container.left
    const mouseY = e.clientY - container.top

    const btnCX = btnPos.x + btn.width / 2
    const btnCY = btnPos.y + btn.height / 2

    const dx = btnCX - mouseX
    const dy = btnCY - mouseY
    const dist = Math.sqrt(dx * dx + dy * dy)

    if (dist > 200) return

    const angle = Math.atan2(dy, dx)
    const flee = 120

    let newX = btnPos.x + Math.cos(angle) * flee
    let newY = btnPos.y + Math.sin(angle) * flee

    const maxX = container.width - btn.width
    const maxY = container.height - btn.height
    newX = Math.max(0, Math.min(newX, maxX))
    newY = Math.max(0, Math.min(newY, maxY))

    setBtnPos({ x: newX, y: newY })
  }

function handleTouchMove(e) {
  if (phase !== 'pre' || !containerRef.current || !btnRef.current) return
  e.preventDefault()
  const touch = e.touches[0]
  const container = containerRef.current.getBoundingClientRect()
  const btn = btnRef.current.getBoundingClientRect()

  const mouseX = touch.clientX - container.left
  const mouseY = touch.clientY - container.top

  const btnCX = btnPos.x + btn.width / 2
  const btnCY = btnPos.y + btn.height / 2

  const dx = btnCX - mouseX
  const dy = btnCY - mouseY
  const dist = Math.sqrt(dx * dx + dy * dy)

  if (dist > 200) return

  const angle = Math.atan2(dy, dx)
  const flee = 120

  let newX = btnPos.x + Math.cos(angle) * flee
  let newY = btnPos.y + Math.sin(angle) * flee

  const maxX = container.width - btn.width
  const maxY = container.height - btn.height
  newX = Math.max(0, Math.min(newX, maxX))
  newY = Math.max(0, Math.min(newY, maxY))

  setBtnPos({ x: newX, y: newY })
}

function handleTouchEnd(e) {
  if (phase !== 'pre') return
  const touch = e.changedTouches[0]
  const btn = btnRef.current.getBoundingClientRect()

  // Check if the touch ended within the button bounds
  if (
    touch.clientX >= btn.left &&
    touch.clientX <= btn.right &&
    touch.clientY >= btn.top &&
    touch.clientY <= btn.bottom
  ) {
    handleClick()
  }
}

  // Initialize button position to center
  useEffect(() => {
    if (posInitialized.current || !containerRef.current || !btnRef.current) return
    const container = containerRef.current.getBoundingClientRect()
    const btn = btnRef.current.getBoundingClientRect()
    setBtnPos({
      x: container.width / 2 - btn.width / 2,
      y: container.height / 2 - btn.height / 2,
    })
    posInitialized.current = true
  })

  function handleClick() {
    if (phase !== 'pre') return
  if (fahhhAudioRef.current) {
    fahhhAudioRef.current.currentTime = 0
    fahhhAudioRef.current.play().catch(() => {})
  }

    clearInterval(tauntIntervalRef.current)
    roastsRef.current = getRandomRoasts()
    setPhase('revealed')

    roastsRef.current.forEach((roast, i) => {
      const t = setTimeout(() => {
        setVisibleRoasts(prev => [...prev, i])
      }, roast.delay)
      roastTimersRef.current.push(t)
    })
  }

  function handleReset() {
    roastTimersRef.current.forEach(clearTimeout)
    roastTimersRef.current = []
    roastsRef.current = []
    setPhase('pre')
    setVisibleRoasts([])
    setBtnTaunt(BUTTON_TAUNTS[0])
    posInitialized.current = false
  }

  async function handleShare() {
    try {
      const result = await shareWithLink({ title: 'Share with someone who deserves it', text: SHARE_TEXT })
      if (result.message) setShareMsg(result.message)
      else setShareMsg('')
    } catch {
      setShareMsg('Share failed — try a different browser.')
    }
  }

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
        .joke-arena {
          position: relative;
          width: 100%;
          height: clamp(320px, 50vw, 480px);
          overflow: hidden;
          border: 3px solid #111;
          border-radius: 16px;
          background: #fff;
          box-shadow: 6px 6px 0 #111;
          touch-action: none;
        }
        .nr-subtitle {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(1.2rem, 3vw, 1.8rem);
          color: #111;
          line-height: 1.4;
          max-width: 600px;
          letter-spacing: -0.5px;
        }
        .escape-btn {
          position: absolute;
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(0.9rem, 2.5vw, 1.1rem);
          padding: 14px 28px;
          background: #a259f7;
          color: #fff;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          box-shadow: 4px 4px 0 #111;
          transition: left 0.2s cubic-bezier(.34,1.56,.64,1), top 0.2s cubic-bezier(.34,1.56,.64,1);
          white-space: nowrap;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          user-select: none;
        }
        .escape-btn-taunt {
          font-family: 'DM Sans', sans-serif;
          font-size: 0.7rem;
          color: rgba(255,255,255,0.7);
          font-style: italic;
          font-weight: 400;
        }
        .roast-line {
          animation: popIn 0.4s cubic-bezier(.34,1.56,.64,1);
          text-align: center;
          font-family: 'Archivo Black', sans-serif;
          line-height: 1.2;
          letter-spacing: -0.5px;
        }
        .btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.95rem;
          padding: 11px 28px;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
          box-shadow: 4px 4px 0 #111;
        }
        .btn:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .btn-yellow { background: #FFD93D; color: #111; }
        @keyframes popIn {
          from { transform: scale(0.7); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
      `}</style>

      <Header
        title="Biggest Joke"
        description="Researchers have studied it for years. The answer will shock you"
        showBack
      />

      <div className="page-layout">
        <p className="nr-subtitle">
            Wanna hear the biggest joke of the century?
          </p>
        <div style={{
          maxWidth: '700px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '32px',
          width: '100%',
        }}>

          {phase === 'pre' && (
            <div
              className="joke-arena"
              ref={containerRef}
              onMouseMove={handleMouseMove}
            onTouchMove={handleTouchMove}
  onTouchEnd={handleTouchEnd}
            >
              <button
                ref={btnRef}
                className="escape-btn"
                onClick={handleClick}
                style={{ left: btnPos.x, top: btnPos.y }}
              >
                Click here to know
                <span className="escape-btn-taunt">{btnTaunt}</span>
              </button>
            </div>
          )}

          {phase === 'revealed' && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '20px',
              width: '100%',
              padding: '20px 0',
            }}>
              {roastsRef.current.map((roast, i) => (
                visibleRoasts.includes(i) && (
                  <div
                    key={i}
                    className="roast-line"
                    style={{
                      fontSize: roast.size,
                      color: roast.color,
                    }}
                  >
                    {roast.text}
                  </div>
                )
              ))}

              {visibleRoasts.length === roastsRef.current.length && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '12px', marginTop: '16px' }}>
                  <button className="btn btn-yellow" onClick={handleReset}>
                    I deserved that. Again.
                  </button>
                  <button type="button" className="btn" onClick={handleShare} style={{ background: '#fff', color: '#111' }}>
                    Share with someone who deserves it
                  </button>
                  {shareMsg && <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '0.9rem', color: '#6BCB77', width: '100%', textAlign: 'center' }}>{shareMsg}</span>}
                </div>
              )}
            </div>
          )}

                {/* Scroll anchor */}
                <div ref={bottomRef} />
        </div>

        <Footer />
      </div>
    </>
  )
}