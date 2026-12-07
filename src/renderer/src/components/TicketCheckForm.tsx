import { useMemo, useState } from 'react'
import { classifyBlock } from '../../../shared/rules/classify'
import { evaluateEligibility } from '../../../shared/rules/eligibility'
import { parsePricePence } from '../../../shared/rules/money'
import type { AppState, Match, TicketCheck } from '../../../shared/types'
import { api } from '../api'
import { StatusBadge } from './ui'

/**
 * Type a block (and optionally a price) to see the category and decision instantly.
 * Add row, seat and match, then "Save to log" to keep a record. Nothing is sent anywhere.
 */
export default function TicketCheckForm({ state, matches, onSaved }: { state: AppState; matches: Match[]; onSaved: () => Promise<void> }) {
  const upcoming = matches.filter((m) => Date.parse(m.kickoffAt) > Date.now() - 6 * 3600_000)
  const [block, setBlock] = useState('')
  const [price, setPrice] = useState('')
  const [row, setRow] = useState('')
  const [seat, setSeat] = useState('')
  const [matchId, setMatchId] = useState<number | null>(upcoming[0]?.id ?? null)
  const [saved, setSaved] = useState<TicketCheck | null>(null)

  const match = matches.find((m) => m.id === matchId) ?? null
  const result = useMemo(() => {
    if (block.trim() === '') return null
    const classification = classifyBlock(block, state.blocks, state.categories)
    const pricePence = price.trim() === '' ? null : parsePricePence(price)
    const priceInvalid = price.trim() !== '' && pricePence === null
    const eligibility =
      pricePence === null
        ? null
        : evaluateEligibility({ classification, pricePence, quantity: 1, confidence: 1 }, state.preferences, state.categories, match?.budgetPence)
    return { classification, eligibility, priceInvalid }
  }, [block, price, state, match])

  async function save() {
    const t = await api.submitTicket({ matchId, block, row, seat, price, quantity: 1 })
    setSaved(t)
    setBlock('')
    setPrice('')
    setRow('')
    setSeat('')
    await onSaved()
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <input
          autoFocus
          value={block}
          onChange={(e) => {
            setBlock(e.target.value)
            setSaved(null)
          }}
          placeholder="Block, e.g. 17"
          aria-label="Block number"
          className="w-36 text-lg font-semibold"
        />
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price £" aria-label="Price" className="w-28" />
        <input value={row} onChange={(e) => setRow(e.target.value)} placeholder="Row" aria-label="Row" className="w-20" />
        <input value={seat} onChange={(e) => setSeat(e.target.value)} placeholder="Seat" aria-label="Seat" className="w-20" />
      </div>

      {result && (
        <div className="mt-4 rounded-lg border border-charcoal-600 bg-charcoal-900 p-4">
          {result.classification.kind === 'unknown' ? (
            <div className="flex items-start gap-3">
              <StatusBadge status="UNKNOWN" />
              <span className="text-sm text-charcoal-400">{result.classification.reason}</span>
            </div>
          ) : (
            <div>
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-semibold">{result.classification.categoryName}</span>
                <span className="text-sm text-charcoal-400">
                  Block {result.classification.block} · {result.classification.stand} · {result.classification.tier} tier
                </span>
              </div>
              {!result.classification.verified && <div className="mt-1 text-xs text-warn">Not yet verified in your Block Map.</div>}
            </div>
          )}
          {result.priceInvalid && <div className="mt-3 text-sm text-warn">That price is not clear. Use a number like 85 or 85.50.</div>}
          {result.eligibility && result.classification.kind === 'classified' && (
            <div className="mt-3 flex items-center gap-3 border-t border-charcoal-700 pt-3">
              <StatusBadge status={result.eligibility.status} />
              <span className="text-sm">{result.eligibility.reason}</span>
            </div>
          )}
          <div className="mt-3 flex items-center gap-3 border-t border-charcoal-700 pt-3">
            <select
              value={matchId ?? ''}
              onChange={(e) => setMatchId(e.target.value ? Number(e.target.value) : null)}
              aria-label="Match"
              className="py-1 text-sm"
            >
              <option value="">No match</option>
              {upcoming.map((m) => (
                <option key={m.id} value={m.id}>
                  vs {m.opponent} ({new Date(m.kickoffAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})
                </option>
              ))}
            </select>
            <button onClick={() => void save()} className="rounded-md bg-charcoal-600 px-3 py-1.5 text-sm font-medium hover:bg-charcoal-400/40">
              Save to log
            </button>
          </div>
        </div>
      )}

      {saved && !result && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          <StatusBadge status={saved.status} />
          <span>{saved.duplicate ? 'Already in your log (not saved twice).' : `Saved: block ${saved.block}. ${saved.reason}`}</span>
        </div>
      )}
    </div>
  )
}
