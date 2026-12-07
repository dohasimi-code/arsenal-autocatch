import { formatPence } from '../../../shared/rules/money'
import type { AppState } from '../../../shared/types'
import BlockLookup from '../components/BlockLookup'
import { Card, OpenExchangeButton } from '../components/ui'

export default function Dashboard({ state, goTo }: { state: AppState; goTo: (p: 'blocks' | 'settings') => void }) {
  const { profile, preferences, categories, blocks } = state
  const accepted = categories.filter((c) => c.accepted)
  const verified = blocks.filter((b) => b.verified).length
  const unassigned = blocks.filter((b) => !b.categoryId).length
  const tiers = [preferences.acceptLower && 'Lower', preferences.acceptUpper && 'Upper'].filter(Boolean).join(' + ') || 'None'

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{profile.name ? `Hello, ${profile.name}` : 'Dashboard'}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-charcoal-400">
            <span className="inline-block h-2 w-2 rounded-full bg-ok" /> Ready · data stored only on this Mac
          </div>
        </div>
        <OpenExchangeButton large />
      </header>

      {verified < blocks.length && (
        <button
          onClick={() => goTo('blocks')}
          className="mb-6 w-full rounded-xl border border-warn/40 bg-warn/10 px-5 py-3 text-left text-sm hover:bg-warn/15"
        >
          <span className="font-semibold text-warn">Block map needs your check:</span> {verified} of {blocks.length} blocks verified,{' '}
          {unassigned} corner blocks have no category yet. Open Block Map →
        </button>
      )}

      <div className="grid grid-cols-3 gap-5">
        <Card title="Block lookup" className="col-span-2">
          <BlockLookup state={state} />
        </Card>

        <Card title="Your preferences" right={<LinkBtn onClick={() => goTo('settings')}>Edit</LinkBtn>}>
          <dl className="space-y-2 text-sm">
            <Row k="Max price" v={formatPence(preferences.maxPricePence)} />
            <Row k="Tickets" v={`${preferences.requiredTicketCount} seat`} />
            <Row k="Tiers" v={tiers} />
            <Row k="Rows" v="Any row" />
            <Row k="Categories" v={`${accepted.length} of ${categories.length}`} />
          </dl>
          <ul className="mt-3 space-y-1 text-xs text-charcoal-400">
            {accepted.map((c) => (
              <li key={c.id}>✓ {c.name}</li>
            ))}
          </ul>
        </Card>

        <Card title="Profile">
          <dl className="space-y-2 text-sm">
            <Row k="Account" v="Personal Arsenal Membership" />
            <Row k="Name" v={profile.name || '—'} />
            <Row k="Reference" v={profile.membershipReference || '—'} />
          </dl>
          <p className="mt-3 text-xs text-charcoal-400">No Arsenal password or payment details are stored.</p>
        </Card>

        <Card title="Upcoming fixtures">
          <p className="text-sm text-charcoal-400">Match calendar and sale-date reminders arrive in Phase 2.</p>
        </Card>

        <Card title="Recent tickets & notifications">
          <p className="text-sm text-charcoal-400">Ticket log and notification history arrive in Phases 2 and 4.</p>
        </Card>
      </div>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-charcoal-400">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  )
}

function LinkBtn({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button onClick={onClick} className="text-xs text-gunner hover:underline">
      {children}
    </button>
  )
}
