import { useState } from 'react'
import type { AppData } from '../App'
import { formatPence, parsePricePence } from '../../../shared/rules/money'
import { formatLocal } from '../../../shared/rules/reminders'
import type { Match, SaleWindowKind } from '../../../shared/types'
import { api } from '../api'
import { Card } from '../components/ui'
import { isoToLocalInput, localInputToIso, relative } from '../lib/dates'

const KINDS: SaleWindowKind[] = ['Ticket Exchange', 'Ballot', 'General sale', 'Other']

export default function MatchesPage({ data, reload }: { data: AppData; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Match | 'new' | null>(null)
  const now = Date.now()
  const upcoming = data.matches.filter((m) => Date.parse(m.kickoffAt) >= now - 6 * 3600_000)
  const past = data.matches.filter((m) => Date.parse(m.kickoffAt) < now - 6 * 3600_000)

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Matches</h1>
          <p className="mt-1 max-w-2xl text-sm text-charcoal-400">
            Add the fixtures you want and the sale dates Arsenal publishes (by email or on the website). You get a desktop
            reminder 30 minutes before, 5 minutes before and when each sale window opens.
          </p>
        </div>
        <button onClick={() => setEditing('new')} className="rounded-md bg-gunner px-4 py-2 text-sm font-semibold hover:bg-gunner-dark">
          + Add match
        </button>
      </header>

      {editing && (
        <MatchForm
          match={editing === 'new' ? null : editing}
          onDone={async () => {
            setEditing(null)
            await reload()
          }}
        />
      )}

      {upcoming.length === 0 && !editing && (
        <Card title="No upcoming matches">
          <p className="text-sm text-charcoal-400">Click "+ Add match" to add your first fixture.</p>
        </Card>
      )}
      {upcoming.map((m) => (
        <MatchCard key={m.id} match={m} onEdit={() => setEditing(m)} reload={reload} />
      ))}

      {past.length > 0 && (
        <details className="text-sm text-charcoal-400">
          <summary className="cursor-pointer">Past matches ({past.length})</summary>
          <div className="mt-3 space-y-3">
            {past.map((m) => (
              <MatchCard key={m.id} match={m} onEdit={() => setEditing(m)} reload={reload} />
            ))}
          </div>
        </details>
      )}
    </div>
  )
}

function MatchCard({ match, onEdit, reload }: { match: Match; onEdit: () => void; reload: () => Promise<void> }) {
  const [adding, setAdding] = useState(false)
  return (
    <Card
      title={`${match.competition} · ${match.venue}`}
      right={
        <div className="flex gap-3 text-xs">
          <button onClick={onEdit} className="text-gunner hover:underline">
            Edit
          </button>
          <button
            onClick={async () => {
              if (window.confirm(`Delete Arsenal vs ${match.opponent} and its sale dates?`)) {
                await api.deleteMatch(match.id)
                await reload()
              }
            }}
            className="text-charcoal-400 hover:text-white"
          >
            Delete
          </button>
        </div>
      }
    >
      <div className="flex items-baseline justify-between">
        <div className="text-xl font-semibold">Arsenal vs {match.opponent}</div>
        <div className="text-sm text-charcoal-400">
          {formatLocal(match.kickoffAt)} · {relative(match.kickoffAt)}
        </div>
      </div>
      <div className="mt-1 text-xs text-charcoal-400">
        Budget: {match.budgetPence !== null ? `${formatPence(match.budgetPence)} (this match only)` : 'your default'}
        {match.notes && ` · ${match.notes}`}
      </div>

      <div className="mt-4 border-t border-charcoal-700 pt-3">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-charcoal-400">Sale dates</div>
        {match.saleWindows.length === 0 && <p className="text-sm text-charcoal-400">None yet. Add one to get reminders.</p>}
        <ul className="space-y-1.5 text-sm">
          {match.saleWindows.map((w) => (
            <li key={w.id} className="flex items-center justify-between">
              <span>
                <span className="font-medium">{w.kind}</span> · {formatLocal(w.opensAt)}
                {w.closesAt && ` to ${formatLocal(w.closesAt)}`}
                <span className="ml-2 text-charcoal-400">{relative(w.opensAt)}</span>
                {w.sourceNote && <span className="ml-2 text-xs text-charcoal-400">({w.sourceNote})</span>}
              </span>
              <button
                aria-label={`Remove ${w.kind} sale date`}
                onClick={async () => {
                  await api.deleteSaleWindow(w.id)
                  await reload()
                }}
                className="text-xs text-charcoal-400 hover:text-white"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        {adding ? (
          <SaleWindowForm
            matchId={match.id}
            onDone={async () => {
              setAdding(false)
              await reload()
            }}
          />
        ) : (
          <button onClick={() => setAdding(true)} className="mt-3 text-sm text-gunner hover:underline">
            + Add sale date
          </button>
        )}
      </div>
    </Card>
  )
}

function MatchForm({ match, onDone }: { match: Match | null; onDone: () => Promise<void> }) {
  const [opponent, setOpponent] = useState(match?.opponent ?? '')
  const [competition, setCompetition] = useState(match?.competition ?? 'Premier League')
  const [venue, setVenue] = useState(match?.venue ?? 'Emirates Stadium')
  const [kickoff, setKickoff] = useState(match ? isoToLocalInput(match.kickoffAt) : '')
  const [budget, setBudget] = useState(match?.budgetPence != null ? (match.budgetPence / 100).toFixed(2) : '')
  const [notes, setNotes] = useState(match?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const kickoffAt = localInputToIso(kickoff)
    const budgetPence = budget.trim() === '' ? null : parsePricePence(budget)
    if (!opponent.trim()) return setError('Enter the opponent.')
    if (!kickoffAt) return setError('Enter the kick-off date and time.')
    if (budget.trim() !== '' && budgetPence === null) return setError('Budget must be a number like 120.')
    await api.saveMatch({ opponent, competition, venue, kickoffAt, budgetPence, notes }, match?.id)
    await onDone()
  }

  return (
    <Card title={match ? 'Edit match' : 'New match'}>
      <div className="grid grid-cols-3 gap-4 text-sm">
        <Field label="Opponent">
          <input value={opponent} onChange={(e) => setOpponent(e.target.value)} aria-label="Opponent" className="w-full" />
        </Field>
        <Field label="Competition">
          <input value={competition} onChange={(e) => setCompetition(e.target.value)} aria-label="Competition" className="w-full" />
        </Field>
        <Field label="Stadium">
          <input value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Stadium" className="w-full" />
        </Field>
        <Field label="Kick-off (your time)">
          <input type="datetime-local" value={kickoff} onChange={(e) => setKickoff(e.target.value)} aria-label="Kick-off" className="w-full" />
        </Field>
        <Field label="Budget for this match (£, optional)">
          <input value={budget} onChange={(e) => setBudget(e.target.value)} aria-label="Match budget" placeholder="Default" className="w-full" />
        </Field>
        <Field label="Notes">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Notes" className="w-full" />
        </Field>
      </div>
      {error && <p className="mt-3 text-sm text-warn">{error}</p>}
      <div className="mt-4 flex gap-3">
        <button onClick={() => void save()} className="rounded-md bg-gunner px-4 py-2 text-sm font-semibold hover:bg-gunner-dark">
          Save match
        </button>
        <button onClick={() => void onDone()} className="px-3 text-sm text-charcoal-400 hover:text-white">
          Cancel
        </button>
      </div>
    </Card>
  )
}

function SaleWindowForm({ matchId, onDone }: { matchId: number; onDone: () => Promise<void> }) {
  const [kind, setKind] = useState<SaleWindowKind>('Ticket Exchange')
  const [opens, setOpens] = useState('')
  const [closes, setCloses] = useState('')
  const [source, setSource] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const opensAt = localInputToIso(opens)
    const closesAt = closes ? localInputToIso(closes) : null
    if (!opensAt) return setError('Enter when it opens.')
    if (closes && !closesAt) return setError('The closing time is not valid.')
    await api.addSaleWindow({ matchId, kind, opensAt, closesAt, sourceNote: source })
    await onDone()
  }

  return (
    <div className="mt-3 rounded-lg border border-charcoal-600 bg-charcoal-900 p-3">
      <div className="grid grid-cols-4 gap-3 text-sm">
        <Field label="Type">
          <select value={kind} onChange={(e) => setKind(e.target.value as SaleWindowKind)} aria-label="Sale type" className="w-full">
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <Field label="Opens (your time)">
          <input type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} aria-label="Opens" className="w-full" />
        </Field>
        <Field label="Closes (optional)">
          <input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} aria-label="Closes" className="w-full" />
        </Field>
        <Field label="Where you saw it">
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. Arsenal email" aria-label="Source" className="w-full" />
        </Field>
      </div>
      {error && <p className="mt-2 text-sm text-warn">{error}</p>}
      <div className="mt-3 flex gap-3">
        <button onClick={() => void save()} className="rounded-md bg-gunner px-3 py-1.5 text-sm font-semibold">
          Save sale date
        </button>
        <button onClick={() => void onDone()} className="text-sm text-charcoal-400 hover:text-white">
          Cancel
        </button>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs text-charcoal-400">{label}</div>
      {children}
    </label>
  )
}
