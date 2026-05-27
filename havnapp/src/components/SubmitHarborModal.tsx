import { useState } from 'react'
import { submitHarbor } from '../lib/supabase'
import type { HarborFormData, HarborType } from '../types/harbor'

const HARBOR_TYPES: { value: HarborType; label: string }[] = [
  { value: 'marina',    label: 'Marina' },
  { value: 'small',     label: 'Liten havn' },
  { value: 'anchorage', label: 'Ankerplass' },
  { value: 'unknown',   label: 'Annet' },
]

const FACILITY_OPTIONS = [
  { id: 'water',        label: '💧 Vann' },
  { id: 'electricity',  label: '⚡ Strøm' },
  { id: 'fuel',         label: '⛽ Drivstoff' },
  { id: 'shower',       label: '🚿 Dusj' },
  { id: 'dump_station', label: '🗑 Tømmestasjon' },
]

interface Props {
  onClose: () => void
}

type State = 'idle' | 'loading' | 'success' | 'error'

const EMPTY_FORM: HarborFormData = {
  name: '', lat: '', lng: '', depth: '', price: '', type: 'small', facilities: [], notes: '',
}

const inputCls =
  'w-full bg-navy-light border border-navy-border rounded-lg px-3 py-2 font-mono text-xs text-white placeholder-gray-600 focus:outline-none focus:border-teal transition-colors'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="font-mono text-[10px] text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </label>
      {children}
    </div>
  )
}

function ModalShell({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm overflow-y-auto py-6"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-navy border border-navy-border rounded-xl w-full max-w-sm mx-4 p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-white text-lg font-semibold">Legg til havn</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gold transition-colors">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function SubmitHarborModal({ onClose }: Props) {
  const [form, setForm] = useState<HarborFormData>(EMPTY_FORM)
  const [state, setState] = useState<State>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  function toggleFacility(id: string) {
    setForm((f) => ({
      ...f,
      facilities: f.facilities.includes(id)
        ? f.facilities.filter((x) => x !== id)
        : [...f.facilities, id],
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const lat = parseFloat(form.lat)
    const lng = parseFloat(form.lng)
    if (isNaN(lat) || isNaN(lng)) {
      setErrorMsg('Ugyldig koordinat')
      setState('error')
      return
    }
    setState('loading')
    const { error } = await submitHarbor({
      name:       form.name.trim(),
      lat,
      lng,
      depth:      form.depth ? parseFloat(form.depth) : null,
      price:      form.price ? parseFloat(form.price) : null,
      facilities: form.facilities,
      notes:      form.notes.trim() || null,
      type:       form.type,
    })
    if (error) {
      setErrorMsg(error)
      setState('error')
    } else {
      setState('success')
    }
  }

  if (state === 'success') {
    return (
      <ModalShell onClose={onClose}>
        <div className="text-center py-6">
          <div className="text-5xl mb-3">⚓</div>
          <p className="font-serif text-white text-lg">Havn registrert!</p>
          <p className="font-mono text-gray-400 text-xs mt-1">Takk for bidraget ditt.</p>
          <button
            onClick={onClose}
            className="mt-5 w-full font-mono text-xs py-2 rounded border border-navy-border text-gray-400 hover:text-white transition-colors"
          >
            Lukk
          </button>
        </div>
      </ModalShell>
    )
  }

  return (
    <ModalShell onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="Havnnavn *">
          <input
            type="text" required value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="f.eks. Drøbak Gjestehavn"
            className={inputCls}
          />
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Breddegrad *">
            <input
              type="number" required step="any" value={form.lat}
              onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
              placeholder="59.1234"
              className={inputCls}
            />
          </Field>
          <Field label="Lengdegrad *">
            <input
              type="number" required step="any" value={form.lng}
              onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
              placeholder="10.6543"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Dybde (m)">
            <input
              type="number" step="0.1" min="0" value={form.depth}
              onChange={(e) => setForm((f) => ({ ...f, depth: e.target.value }))}
              placeholder="3.5"
              className={inputCls}
            />
          </Field>
          <Field label="Pris (kr/natt)">
            <input
              type="number" step="1" min="0" value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              placeholder="350"
              className={inputCls}
            />
          </Field>
        </div>

        <Field label="Type">
          <select
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as HarborType }))}
            className={inputCls}
          >
            {HARBOR_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </Field>

        <div>
          <span className="font-mono text-[10px] text-gray-400 uppercase tracking-wider block mb-1.5">
            Fasiliteter
          </span>
          <div className="flex flex-wrap gap-1.5">
            {FACILITY_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => toggleFacility(f.id)}
                className={`font-mono text-[11px] px-2 py-1 rounded border transition-colors ${
                  form.facilities.includes(f.id)
                    ? 'bg-teal/20 border-teal text-teal'
                    : 'border-navy-border text-gray-500 hover:border-teal/50 hover:text-teal'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Notater">
          <textarea
            rows={2} value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Åpent 1. mai – 30. sept. VHF 16."
            className={`${inputCls} resize-none`}
          />
        </Field>

        {state === 'error' && (
          <p className="font-mono text-xs text-red-400">{errorMsg}</p>
        )}

        <button
          type="submit"
          disabled={state === 'loading'}
          className="w-full py-2.5 rounded-lg bg-gold hover:bg-gold-light disabled:opacity-50 font-mono text-sm font-semibold text-navy transition-colors"
        >
          {state === 'loading' ? 'Lagrer…' : 'Legg til havn'}
        </button>
      </form>
    </ModalShell>
  )
}
