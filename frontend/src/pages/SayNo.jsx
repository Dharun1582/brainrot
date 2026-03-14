import { useState } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { fetchSayNo } from '../api/index.js'

export default function SayNo() {
  const [reason, setReason] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  async function handleThink() {
    setLoading(true)
    setError(null)
    setCopied(false)
    try {
      const data = await fetchSayNo()
      setReason(data.reason)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleCopy() {
    if (!reason) return
    navigator.clipboard.writeText(reason).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <>
      <style>{`
        .nr-page {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 32px;
          text-align: center;
          width: 100%;
        }

        .nr-subtitle {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(1.2rem, 3vw, 1.8rem);
          color: #111;
          line-height: 1.4;
          max-width: 600px;
          letter-spacing: -0.5px;
        }

        .nr-card {
          background: #fff;
          border: 3px solid #111;
          border-radius: 16px;
          box-shadow: 6px 6px 0 #111;
          padding: clamp(24px, 4vw, 40px) clamp(24px, 5vw, 56px);
          min-height: 140px;
          width: 100%;
          max-width: 640px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .nr-reason {
          font-family: 'Archivo Black', sans-serif;
          font-size: clamp(1.2rem, 3vw, 2rem);
          color: #111;
          line-height: 1.3;
          letter-spacing: -0.5px;
          animation: popIn 0.3s cubic-bezier(.34,1.56,.64,1);
        }

        .nr-placeholder {
          font-family: 'DM Sans', sans-serif;
          font-size: 1rem;
          color: #bbb;
        }

        .nr-error {
          font-family: 'Archivo Black', sans-serif;
          font-size: 0.95rem;
          color: #FF6B6B;
          text-transform: uppercase;
          letter-spacing: 1px;
          line-height: 1.5;
        }

        .nr-actions {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          justify-content: center;
        }

        .btn {
          font-family: 'Archivo Black', sans-serif;
          font-size: 1rem;
          padding: 14px 32px;
          border: 3px solid #111;
          border-radius: 999px;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
          box-shadow: 4px 4px 0 #111;
        }

        .btn:hover  { transform: translateY(-2px); box-shadow: 6px 6px 0 #111; }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: 4px 4px 0 #111; }
        .btn-yellow { background: #FFD93D; color: #111; }
        .btn-dark   { background: #111;    color: #fff; }

        .spinner {
          width: 18px;
          height: 18px;
          border: 3px solid #111;
          border-top-color: transparent;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
          display: inline-block;
          vertical-align: middle;
          margin-right: 8px;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @keyframes popIn {
          from { transform: scale(0.85); opacity: 0; }
          to   { transform: scale(1);    opacity: 1; }
        }

        @media (max-width: 480px) {
          .nr-actions { flex-direction: column; width: 100%; max-width: 320px; }
          .btn { width: 100%; }
        }
      `}</style>

      <Header
        title="Say No"
        description="Say no without saying no!!"
        showBack
      />

      <div className="page-layout">
        <div className="nr-page">

          <p className="nr-subtitle">
            Tired of thinking how to say no?<br />We got you covered...
          </p>

          <div className="nr-card">
            {error ? (
              <div className="nr-error">{error}</div>
            ) : reason ? (
              <div className="nr-reason" key={reason}>{reason}</div>
            ) : (
              <div className="nr-placeholder">Your excuse will appear here...</div>
            )}
          </div>

          <div className="nr-actions">
            <button
              className="btn btn-yellow"
              onClick={handleThink}
              disabled={loading}
            >
              {loading
                ? <><span className="spinner" />Thinking...</>
                : '🎲 Give me one'}
            </button>

            {reason && !error && (
              <button className="btn btn-dark" onClick={handleCopy}>
                {copied ? '✅ Copied!' : '📋 Copy'}
              </button>
            )}
          </div>

        </div>

        <Footer />
      </div>
    </>
  )
}