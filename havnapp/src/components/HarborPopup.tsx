import type { HarborFeatureProps } from '../types/harbor'

const FACILITY_LABELS: Record<string, string> = {
  water: '💧 Vann',
  electricity: '⚡ Strøm',
  fuel: '⛽ Drivstoff',
  shower: '🚿 Dusj',
  dump_station: '🗑 Tømmestasjon',
}

const TYPE_LABEL: Record<string, string> = {
  marina: 'Marina',
  anchorage: 'Ankerplass',
  small: 'Liten havn',
  unknown: 'Havn',
}

interface Props {
  properties: HarborFeatureProps
}

export default function HarborPopup({ properties: p }: Props) {
  return (
    <div className="p-3 min-w-[220px] font-mono">
      <div className="border-b border-gold/40 pb-2 mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-gold text-base">⚓</span>
          <span className="font-serif text-white font-semibold text-sm leading-tight">
            {p.name}
          </span>
        </div>
        <div className="text-xs text-teal mt-0.5">
          {TYPE_LABEL[p.type] ?? 'Havn'}
          {p.source === 'supabase' && (
            <span className="ml-2 text-gold/70">★ Brukerdata</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-2">
        <div className="bg-navy-light rounded p-1.5">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider">Dybde</div>
          <div className="text-teal text-sm font-medium">
            {p.depth != null ? `${p.depth} m` : '—'}
          </div>
        </div>
        <div className="bg-navy-light rounded p-1.5">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider">Pris</div>
          <div className="text-teal text-sm font-medium">
            {p.price != null ? `${p.price} kr` : '—'}
          </div>
        </div>
      </div>

      {p.facilities.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {p.facilities.map((f) => (
            <span
              key={f}
              className="text-[10px] bg-teal/10 border border-teal/30 text-teal px-1.5 py-0.5 rounded"
            >
              {FACILITY_LABELS[f] ?? f}
            </span>
          ))}
        </div>
      )}

      {p.notes && (
        <p className="text-[11px] text-gray-400 border-t border-navy-border pt-2 leading-relaxed">
          {p.notes}
        </p>
      )}
    </div>
  )
}
