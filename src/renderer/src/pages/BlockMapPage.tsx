import { useMemo, useState } from 'react'
import type { AppState, BlockEntry, CategoryId } from '../../../shared/types'
import { api } from '../api'
import { Card } from '../components/ui'

type Filter = 'all' | 'unverified' | 'unassigned'

export default function BlockMapPage({ state, reload }: { state: AppState; reload: () => Promise<void> }) {
  const [filter, setFilter] = useState<Filter>('unverified')
  const [tier, setTier] = useState<'All' | 'Lower' | 'Upper'>('All')

  const rows = useMemo(
    () =>
      state.blocks.filter(
        (b) =>
          (tier === 'All' || b.tier === tier) &&
          (filter === 'all' || (filter === 'unverified' && !b.verified) || (filter === 'unassigned' && !b.categoryId))
      ),
    [state.blocks, filter, tier]
  )
  const verified = state.blocks.filter((b) => b.verified).length

  async function save(b: BlockEntry, change: { categoryId?: CategoryId | null; verified?: boolean }) {
    await api.updateBlock(b.block, change)
    await reload()
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Block Map</h1>
          <p className="mt-1 max-w-2xl text-sm text-charcoal-400">
            Which of your six categories each block belongs to. This is a draft read from Arsenal's seating plan: check each block,
            fix the category if needed, and tick Verified.
          </p>
        </div>
        <button onClick={() => void api.openLink('seatingPlan')} className="text-sm text-gunner hover:underline">
          Official seating plan ↗
        </button>
      </header>

      <Card
        title={`${verified} of ${state.blocks.length} verified`}
        right={
          <div className="flex gap-2 text-sm">
            <select value={tier} onChange={(e) => setTier(e.target.value as typeof tier)} aria-label="Tier filter">
              <option>All</option>
              <option>Lower</option>
              <option>Upper</option>
            </select>
            <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Show">
              <option value="unverified">Not yet verified</option>
              <option value="unassigned">No category</option>
              <option value="all">All blocks</option>
            </select>
          </div>
        }
      >
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-charcoal-700">
          <div className="h-full bg-ok" style={{ width: `${(verified / state.blocks.length) * 100}%` }} />
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-charcoal-700 text-left text-xs uppercase tracking-wider text-charcoal-400">
              <th className="py-2">Block</th>
              <th>Stand</th>
              <th>Tier</th>
              <th>Category</th>
              <th className="text-right">Verified</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.block} className="border-b border-charcoal-700/60">
                <td className="py-2 text-base font-semibold">{b.block}</td>
                <td className="text-charcoal-400">{b.stand}</td>
                <td>{b.tier}</td>
                <td>
                  <select
                    value={b.categoryId ?? ''}
                    onChange={(e) => void save(b, { categoryId: (e.target.value || null) as CategoryId | null })}
                    aria-label={`Category for block ${b.block}`}
                    className={`py-1 text-sm ${b.categoryId ? '' : 'border-warn text-warn'}`}
                  >
                    <option value="">— Not one of my six —</option>
                    {state.categories
                      .filter((c) => c.tier === b.tier)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </td>
                <td className="text-right">
                  <input
                    type="checkbox"
                    checked={b.verified}
                    onChange={(e) => void save(b, { verified: e.target.checked })}
                    aria-label={`Verified block ${b.block}`}
                    className="h-4 w-4 accent-[#2fbf71]"
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-charcoal-400">
                  Nothing to show with this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
