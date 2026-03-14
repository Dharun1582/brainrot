import { useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { useAuth } from '../context/AuthContext'

export default function AuthPage() {
  const { googleSignIn } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleGoogle = async (resp) => {
    setError('')
    setBusy(true)
    try {
      await googleSignIn(resp.credential)
    } catch (err) {
      setError(err.message || 'Google sign-in failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <style>{`
        .auth-overlay {
          position: fixed; inset: 0;
          background: #f5f0e8;
          background-image: radial-gradient(#ccc 1px, transparent 1px);
          background-size: 24px 24px;
          display: flex; align-items: center; justify-content: center;
          padding: 20px; z-index: 9999;
        }
        .auth-card {
          background: #fff; border: 4px solid #111; border-radius: 20px;
          box-shadow: 8px 8px 0 #111; padding: 32px; max-width: 400px; width: 100%;
          animation: authPop 0.3s cubic-bezier(0.34,1.56,0.64,1);
        }
        @keyframes authPop { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .auth-title {
          font-family: 'Archivo Black', sans-serif; font-size: 1.8rem;
          color: #111; text-align: center; margin: 0 0 4px;
        }
        .auth-sub {
          font-family: 'DM Sans', sans-serif; font-size: 0.9rem;
          color: #555; text-align: center; margin: 0 0 24px;
        }
        .auth-error {
          font-family: 'DM Sans', sans-serif; font-size: 0.85rem;
          color: #FF6B6B; text-align: center; min-height: 20px; margin: 12px 0 0;
        }
        .google-wrap { display: flex; justify-content: center; }
      `}</style>

      <div className="auth-overlay">
        <div className="auth-card">
          <h1 className="auth-title">Brainrot 🥀</h1>
          <p className="auth-sub">Sign in to continue</p>

          <div className="google-wrap">
            <GoogleLogin
              onSuccess={handleGoogle}
              onError={() => setError('Google sign-in failed')}
              shape="pill"
              size="large"
              width="100%"
            />
          </div>

          {busy && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
              <div style={{
                width: '24px', height: '24px', border: '3px solid #ddd', borderTopColor: '#111',
                borderRadius: '50%', animation: 'spin 0.6s linear infinite',
              }} />
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          )}

          <div className="auth-error">{error}</div>
        </div>
      </div>
    </>
  )
}
