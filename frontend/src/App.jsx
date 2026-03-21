import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { AuthProvider, useAuth } from './context/AuthContext'
import { NewPBProvider } from './context/NewPBContext'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import DrawPerfectCircle from './pages/DrawPerfectCircle'
import SayNo from './pages/SayNo'
import ReactionTime from './pages/ReactionTime'
import DoNot from './pages/DoNot'
import BiggestJoke from './pages/BiggestJoke'
import PixelBreaker from './pages/PixelBreaker'
import DinoRun from './pages/DinoRun'
import FillTheGlass from './pages/FillTheGlass'
import ZigZag from './pages/ZigZag'
import Canvas from './pages/Canvas'
import TypeRight from './pages/TypeRight'
import Snake from './pages/Snake'
import OddOneOut from './pages/OddOneOut'
import Leaderboards from './pages/Leaderboards'

function AppRoutes() {
  const { user, loading } = useAuth()

  if (loading) return (
    <div style={{
      position: 'fixed', inset: 0,
      background: '#f5f0e8',
      backgroundImage: 'radial-gradient(#ccc 1px, transparent 1px)',
      backgroundSize: '24px 24px',
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px',
    }}>
      <div style={{
        width: '36px', height: '36px', border: '4px solid #ddd', borderTopColor: '#111',
        borderRadius: '50%', animation: 'spin 0.6s linear infinite',
      }} />
      <span style={{ fontFamily: "'Archivo Black', sans-serif", fontSize: '0.9rem', color: '#111' }}>
        Signing in...
      </span>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )

  if (!user) return <AuthPage />

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/draw-perfect-circle" element={<DrawPerfectCircle />} />
        <Route path="/say-no" element={<SayNo />} />
        <Route path="/reaction-time" element={<ReactionTime />} />
        <Route path="/do-not" element={<DoNot />} />
        <Route path="/biggest-joke" element={<BiggestJoke />} />
        <Route path="/pixel-breaker" element={<PixelBreaker />} />
        <Route path="/dino-run" element={<DinoRun />} />
        <Route path="/fill-the-glass" element={<FillTheGlass />} />
        <Route path="/zig-zag" element={<ZigZag />} />
        <Route path="/canvas" element={<Canvas />} />
        <Route path="/type-right" element={<TypeRight />} />
        <Route path="/snake" element={<Snake />} />
        <Route path="/odd-one-out" element={<OddOneOut />} />
        <Route path="/leaderboards" element={<Leaderboards />} />
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <NewPBProvider>
          <AppRoutes />
        </NewPBProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  )
}
