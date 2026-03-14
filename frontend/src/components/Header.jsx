import { useNavigate } from 'react-router-dom'

export default function Header({ title, description, showBack = false }) {
  const navigate = useNavigate()

  return (
    <div style={{
      width: '100%',
      borderBottom: '3px solid #111',
      padding: 'clamp(12px, 3vw, 20px) clamp(16px, 4vw, 48px)',
    }}>
      <div style={{
        maxWidth: '1100px',
        margin: '0 auto',
      }}>

        {/* Title + Back button row */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}>
          <h1 style={{
            fontFamily: '"Archivo Black", sans-serif',
            fontSize: 'clamp(2rem, 7vw, 3.5rem)',
            color: '#111',
            letterSpacing: '-2px',
            lineHeight: 1,
          }}>
            {title}
          </h1>

          {showBack && (
            <button
              onClick={() => navigate('/')}
              style={{
                fontFamily: '"Archivo Black", sans-serif',
                fontSize: '0.95rem',
                padding: '10px 20px',
                border: '3px solid #111',
                borderRadius: '999px',
                cursor: 'pointer',
                background: '#111',
                color: '#fff',
                boxShadow: '4px 4px 0 #555',
                transition: 'transform 0.15s, box-shadow 0.15s',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-2px)'
                e.currentTarget.style.boxShadow = '6px 6px 0 #555'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '4px 4px 0 #555'
              }}
            >
              ← Back
            </button>
          )}
        </div>

        {/* Description — full width below */}
        {description && (
          <p style={{
            fontFamily: '"DM Sans", sans-serif',
            color: '#555',
            marginTop: '10px',
            fontSize: '1rem',
            width: '100%',
          }}>
            {description}
          </p>
        )}

      </div>
    </div>
  )
}