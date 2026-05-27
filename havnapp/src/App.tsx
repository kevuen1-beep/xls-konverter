import { useEffect, useState, useCallback } from 'react'
import Map from './components/Map'
import AuthModal from './components/AuthModal'
import SubmitHarborModal from './components/SubmitHarborModal'
import { supabase } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [showAuth, setShowAuth] = useState(false)
  const [showSubmit, setShowSubmit] = useState(false)
  const [showHarbors, setShowHarbors] = useState(true)
  const [mapStyle, setMapStyle] = useState<'nautical' | 'satellite'>('nautical')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  const handleAuthClick = useCallback(() => {
    if (session) {
      setShowSubmit(true)
    } else {
      setShowAuth(true)
    }
  }, [session])

  return (
    <div className="relative w-full h-full">
      {/* Header */}
      <header
        className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4"
        style={{
          height: '48px',
          background: 'rgba(10,22,40,0.95)',
          borderBottom: '1px solid #1e3a5f',
          backdropFilter: 'blur(6px)',
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-2">
          <span className="text-gold font-bold text-lg">⚓</span>
          <span className="font-serif text-white font-semibold tracking-wide">HavnApp</span>
          <span className="hidden sm:inline font-mono text-[10px] text-teal border border-teal/40 px-1.5 py-0.5 rounded">
            BETA
          </span>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMapStyle('nautical')}
            className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-colors ${
              mapStyle === 'nautical'
                ? 'bg-teal/20 border-teal text-teal'
                : 'border-navy-border text-gray-400 hover:border-teal/50 hover:text-teal'
            }`}
          >
            Sjøkart
          </button>
          <button
            onClick={() => setMapStyle('satellite')}
            className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-colors ${
              mapStyle === 'satellite'
                ? 'bg-ocean/20 border-ocean text-ocean-light'
                : 'border-navy-border text-gray-400 hover:border-ocean/50 hover:text-ocean-light'
            }`}
          >
            Satellitt
          </button>
          <button
            onClick={() => setShowHarbors((v) => !v)}
            className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-colors ${
              showHarbors
                ? 'bg-gold/20 border-gold text-gold'
                : 'border-navy-border text-gray-400 hover:border-gold/50 hover:text-gold'
            }`}
          >
            {showHarbors ? '⚓ Havner' : '⚓ Skjult'}
          </button>
          <button
            onClick={handleAuthClick}
            title={session ? session.user.email : 'Logg inn'}
            className="font-mono text-[11px] px-2.5 py-1.5 rounded border border-navy-border text-gray-400 hover:border-gold/50 hover:text-gold transition-colors"
          >
            {session ? '+ Legg til' : 'Logg inn'}
          </button>
          {session && (
            <button
              onClick={() => supabase.auth.signOut()}
              title="Logg ut"
              className="font-mono text-[11px] px-2 py-1.5 rounded border border-navy-border text-gray-500 hover:text-red-400 hover:border-red-400/50 transition-colors"
            >
              ✕
            </button>
          )}
        </div>
      </header>

      {/* Map fills everything below header */}
      <Map mapStyle={mapStyle} showHarbors={showHarbors} />

      {/* Legend sidebar */}
      <div className="absolute bottom-12 left-3 z-10 font-mono text-[10px]">
        <div
          className="rounded-lg px-3 py-2 space-y-1"
          style={{ background: 'rgba(10,22,40,0.85)', border: '1px solid #1e3a5f' }}
        >
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: '#d4a843' }} />
            <span className="text-gray-300">Marina</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: '#0e7c7b' }} />
            <span className="text-gray-300">Liten havn</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: '#1a64b4' }} />
            <span className="text-gray-300">Ankerplass</span>
          </div>
        </div>
      </div>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
      {showSubmit && session && (
        <SubmitHarborModal onClose={() => setShowSubmit(false)} />
      )}
    </div>
  )
}
