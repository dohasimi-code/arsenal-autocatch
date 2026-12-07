import type { AppData, Page } from '../App'
import { formatPence } from '../../../shared/rules/money'
import { formatLocal, upcomingWindows } from '../../../shared/rules/reminders'
import { api } from '../api'
import TicketCheckForm from '../components/TicketCheckForm'
import { Card, OpenExchangeButton, StatusBadge } from '../components/ui'
import { relative } from '../lib/dates'

export default function Dashboard({ data, goTo, reload }: { data: AppData; goTo: (p: Page) => void; reload: () => Promise<void> }) {
  const { state, matches, tickets, notifications } = data
  const { profile, preferences, categories, blocks } = state
  const accepted = categories.filter((c) => c.accepted)
  const verified = blocks.filter((b) => b.verified).length
  const unassigned = blocks.filter((b) => !b.categoryId).length
  const tiers = [preferences.acceptLower && 'Lower', preferences.acceptUpper && 'Upper'].filter(Boolean).join(' + ') || 'None'
  const windows = upcomingWindows(matches, new Date()).slice(0, 4)
  const nextMatches = matches.filter((m) => Date.parse(m.kickoffAt) > Date.now()).slice(0, 4)
  const unread = notifications.filter((n) => !n.read)

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{profile.name ? `Hello, ${profile.name}` : 'Dashboard'}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-charcoal-400">
            <span className="inline-block h-2 w-2 rounded-full bg-ok" /> Ready · reminders on · data stored only on this Mac
          </div>
        </div>
        <OpenExchangeButton large />
      </header>

      {verified < blocks.length && (
        <button
          onClick={() => goTo('blocks')}
          className="mb-6 w-full rounded-xl border border-warn/40 bg-warn/10 px-5 py-3 text-left text-sm hover:bg-warn/15"
        >
          <span className="font-semibold text-warn">Block map needs your check:</span> {verified} of {blocks.length} blocks verified
          {unassigned > 0 ? `, ${unassigned} blocks have no category yet` : ''}. Open Block Map →
        </button>
      )}

      <div className="grid grid-cols-3 gap-5">
        <Card title="Check a ticket" className="col-span-2">
          <TicketCheckForm state={state} matches={matches} onSaved={reload} />
        </Card>

        <Card title="Next sale windows" right={<LinkBtn onClick={() => goTo('matches')}>Manage</LinkBtn>}>
          {windows.length === 0 ? (
            <p className="text-sm text-charcoal-400">No sale dates yet. Add a match and its sale dates on the Matches page to get reminders.</p>
          ) : (
            <ul className="space-y-3">
              {windows.map(({ match, window }) => (
                <li key={window.id} className="text-sm">
                  <div className="font-medium">
                    {window.kind} · vs {match.opponent}
                  </div>
                  <div className="text-charcoal-400">
                    {formatLocal(window.opensAt)} · <span className="text-white">{relative(window.opensAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Upcoming fixtures">
          {nextMatches.length === 0 ? (
            <p className="text-sm text-charcoal-400">No matches yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {nextMatches.map((m) => (
                <li key={m.id} className="flex justify-between gap-3">
                  <span className="font-medium">vs {m.opponent}</span>
                  <span className="text-charcoal-400">{formatLocal(m.kickoffAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent tickets">
          {tickets.length === 0 ? (
            <p className="text-sm text-charcoal-400">Tickets you save appear here.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {tickets.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span>
                    Block {t.block}
                    {t.row && ` · Row ${t.row}`} · {t.pricePence !== null ? formatPence(t.pricePence) : '—'}
                  </span>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title={`Notifications${unread.length ? ` (${unread.length} new)` : ''}`}
          right={
            unread.length > 0 ? (
              <LinkBtn
                onClick={async () => {
                  await api.markNotificationsRead(unread.map((n) => n.id))
                  await reload()
                }}
              >
                Mark all read
              </LinkBtn>
            ) : undefined
          }
        >
          {notifications.length === 0 ? (
            <p className="text-sm text-charcoal-400">Reminders and ticket alerts appear here.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {notifications.slice(0, 6).map((n) => (
                <li key={n.id} className={n.read ? 'text-charcoal-400' : ''}>
                  <div className="font-medium">{n.title}</div>
                  <div className="text-xs text-charcoal-400">{relative(n.createdAt)}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Your preferences" right={<LinkBtn onClick={() => goTo('settings')}>Edit</LinkBtn>}>
          <dl className="space-y-2 text-sm">
            <Row k="Max price" v={formatPence(preferences.maxPricePence)} />
            <Row k="Tickets" v={`${preferences.requiredTicketCount} seat`} />
            <Row k="Tiers" v={tiers} />
            <Row k="Rows" v="Any row" />
            <Row k="Categories" v={`${accepted.length} of ${categories.length}`} />
          </dl>
        </Card>

        <Card title="Profile" className="col-span-2">
          <dl className="space-y-2 text-sm">
            <Row k="Account" v="Personal Arsenal Membership" />
            <Row k="Name" v={profile.name || '—'} />
          </dl>
          <p className="mt-3 text-xs text-charcoal-400">No Arsenal password or payment details are stored.</p>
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
