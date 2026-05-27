import { useState } from 'react'
import { sendMagicLink } from '../lib/supabase'

interface Props {
  onClose: () => void
}

type State = 'idle' | 'loading' | 'sent' | 'error'

export default function AuthModal({ onClose }: Props) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<State>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setState('loading')
    const { error } = await sendMagicLink(email.trim())
    if (error) {
      setErrorMsg(error)
      setState('error')
    } else {
      setState('sent')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-navy border border-navy-border rounded-xl w-full max-w-sm mx-4 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-serif text-white text-xl font-semibold">Logg inn</h2>
            <p className="font-mono text-xs text-gray-400 mt-0.5">
              Få tilgang til å legge til havner
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gold transition-colors text-xl leading-none"
          >
            ✕
          </button>
        </div>

        {state === 'sent' ? (
          <div className="text-center py-4">
            <div className="text-4xl mb-3">📧</div>
            <p className="font-mono text-teal text-sm">Sjekk e-posten din</p>
            <p className="font-mono text-gray-400 text-xs mt-2">
              Vi har sendt en magic link til{' '}
              <strong className="text-white">{email}</strong>
            </p>
            <button
              onClick={onClose}
              className="mt-5 w-full font-mono text-xs py-2 rounded border border-navy-border text-gray-400 hover:text-white transition-colors"
            >
              Lukk
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <label className="block font-mono text-xs text-gray-400 mb-1.5 uppercase tracking-wider">
              E-postadresse
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seilas@eksempel.no"
              required
              className="w-full bg-navy-light border border-navy-border rounded-lg px-3 py-2.5 font-mono text-sm text-white placeholder-gray-600 focus:outline-none focus:border-teal transition-colors"
            />

            {state === 'error' && (
              <p className="font-mono text-xs text-red-400 mt-2">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={state === 'loading'}
              className="w-full mt-4 py-2.5 rounded-lg bg-teal hover:bg-teal-light disabled:opacity-50 disabled:cursor-not-allowed font-mono text-sm font-medium text-white transition-colors"
            >
              {state === 'loading' ? 'Sender…' : 'Send magic link'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
