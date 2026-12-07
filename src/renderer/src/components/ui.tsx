import type { ReactNode } from 'react'
import type { EligibilityStatus } from '../../../shared/rules/eligibility'
import { api } from '../api'

export function Card({ title, children, right, className = '' }: { title: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-charcoal-700 bg-charcoal-800 p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-charcoal-400">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

const STATUS_STYLE: Record<EligibilityStatus | 'UNKNOWN', { label: string; cls: string }> = {
  ELIGIBLE: { label: 'ELIGIBLE', cls: 'bg-ok/15 text-ok border-ok/40' },
  REJECTED: { label: 'REJECTED', cls: 'bg-gunner/15 text-gunner border-gunner/40' },
  NEEDS_VERIFICATION: { label: 'NEEDS VERIFICATION', cls: 'bg-warn/15 text-warn border-warn/40' },
  UNKNOWN: { label: 'UNKNOWN', cls: 'bg-warn/15 text-warn border-warn/40' }
}

export function StatusBadge({ status }: { status: EligibilityStatus | 'UNKNOWN' }) {
  const s = STATUS_STYLE[status]
  return <span className={`inline-block rounded-md border px-2.5 py-1 text-xs font-bold tracking-wide ${s.cls}`}>{s.label}</span>
}

export function OpenExchangeButton({ large = false }: { large?: boolean }) {
  return (
    <button
      onClick={() => void api.openLink('exchange')}
      className={`rounded-lg bg-gunner font-semibold tracking-wide text-white shadow-lg shadow-gunner/20 hover:bg-gunner-dark ${
        large ? 'px-6 py-4 text-base' : 'px-4 py-2 text-sm'
      }`}
    >
      OPEN ARSENAL TICKET EXCHANGE ↗
    </button>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span className="text-sm">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-gunner' : 'bg-charcoal-600'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  )
}
