import { useNavigate } from 'react-router-dom'
import { useState } from 'react'

export default function PageCard({ title, description, route, color, rotatedText, tag }) {
  const navigate = useNavigate()
  const [hovered, setHovered] = useState(false)

  return (
    <div
      onClick={() => navigate(route)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: '#fff',
        border: '3px solid #111',
        borderRadius: '14px',
        cursor: 'pointer',
        transform: hovered ? 'translateY(-5px) rotate(-0.8deg)' : 'translateY(0) rotate(0deg)',
        transition: 'transform 0.2s cubic-bezier(.34,1.56,.64,1), box-shadow 0.2s',
        boxShadow: hovered ? '7px 7px 0px #111' : '4px 4px 0px #111',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Color band */}
      <div style={{
        background: color,
        height: '100px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderBottom: '3px solid #111',
        overflow: 'hidden',
        padding: '10px',
        flexShrink: 0,
      }}>
        <span style={{
          fontFamily: '"Archivo Black", sans-serif',
          fontSize: '1.7rem',
          color: '#111',
          textAlign: 'center',
          lineHeight: 1.1,
          transform: 'rotate(-5deg)',
          display: 'block',
          letterSpacing: '-1px',
          textTransform: 'uppercase',
          wordBreak: 'break-word',
        }}>
          {rotatedText}
        </span>
      </div>

      {/* Text content */}
      <div style={{
        padding: '14px 16px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        flex: 1,
      }}>
        <h2 style={{
          margin: 0,
          fontSize: '1rem',
          fontFamily: '"Archivo Black", sans-serif',
          color: '#111',
          letterSpacing: '-0.3px',
        }}>
          {title}
        </h2>
        <p style={{
          margin: 0,
          fontSize: '0.78rem',
          color: '#555',
          lineHeight: '1.45',
          fontFamily: '"DM Sans", sans-serif',
          flex: 1,
        }}>
          {description}
        </p>

        {/* Tag */}
        {tag && (
          <div style={{ marginTop: '8px' }}>
            <span style={{
              fontFamily: '"Archivo Black", sans-serif',
              fontSize: '0.6rem',
              letterSpacing: '1.5px',
              textTransform: 'uppercase',
              padding: '3px 8px',
              borderRadius: '999px',
              border: '2px solid #111',
              background: '#f5f0e8',
              color: '#111',
              display: 'inline-block',
            }}>
              {tag}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}