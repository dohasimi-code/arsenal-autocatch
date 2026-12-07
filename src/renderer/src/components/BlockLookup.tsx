import { useMemo, useState } from 'react'
import { classifyBlock } from '../../../shared/rules/classify'
import { evaluateEligibility } from '../../../shared/rules/eligibility'
import { parsePricePence } from '../../../shared/rules/money'
import type { AppState } from '../../../shared/types'
import { StatusBadge } from './ui'

/** Type a block (and optionally a price) and see the category and decision instantly. Nothing is sent anywhere. */
export default function BlockLookup({ state }: { state: AppState }) {
  const [block, setBlock] = useState('')
  const [price, setPrice] = useState('')

  const result = useMemo(() => {
    if (block.trim() === '') return null
    const classification = classifyBlock(block, state.blocks, state.categories)
    const pricePence = price.trim() === '' ? null : parsePricePence(price)
    const priceInvalid = price.trim() !== '' && pricePence === null
    const eligibility =
      pricePence === null ? null : evaluateEligibility({ classification, pricePence, quantity: 1, confidence: 1 }, state.preferences, state.categories)
    return { classification, eligibility, priceInvalid }
  }, [block, price, state])

  return (
    <div>
      <div className="flex gap-3">
        <input
          autoFocus
          value={block}
          onChange={(e) => setBlock(e.target.value)}
          placeholder="Block, e.g. 17"
          aria-label="Block number"
          className="w-40 text-lg font-semibold"
        />
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price £ (optional)" aria-label="Price" className="w-44" />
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
              {!result.classification.verified && (
                <div className="mt-1 text-xs text-warn">Draft mapping, not yet verified by you.</div>
              )}
            </div>
          )}
          {result.priceInvalid && <div className="mt-3 text-sm text-warn">That price is not clear. Use a number like 85 or 85.50.</div>}
          {result.eligibility && result.classification.kind === 'classified' && (
            <div className="mt-3 flex items-center gap-3 border-t border-charcoal-700 pt-3">
              <StatusBadge status={result.eligibility.status} />
              <span className="text-sm">{result.eligibility.reason}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
