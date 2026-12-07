import { useCallback, useEffect, useState } from 'react'
import type { AppNotification, AppState, Match, TicketCheck } from '../../shared/types'
import { api } from './api'
import BlockMapPage from './pages/BlockMapPage'
import Dashboard from './pages/Dashboard'
import MatchesPage from './pages/MatchesPage'
import SettingsPage from './pages/SettingsPage'

export type Page = 'dashboard' | 'matches' | 'blocks' | 'settings'

export interface AppData {
  state: AppState
  matches: Match[]
  tickets: TicketCheck[]
  notifications: AppNotification[]
}

const NAV: { id: Page; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'matches', label: 'Matches' },
  { id: 'blocks', label: 'Block Map' },
  { id: 'settings', label: 'Preferences' }
]

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [data, setData] = useState<AppData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [state, matches, tickets, notifications] = await Promise.all([
        api.getState(),
        api.listMatches(),
        api.listTickets(),
        api.listNotifications()
      ])
      setData({ state, matches, tickets, notifications })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    void reload()
    return api.onDataChanged(() => void reload())
  }, [reload])

  return (
    <div className="flex h-full">
      <aside className="flex w-56 shrink-0 flex-col border-r border-charcoal-700 bg-charcoal-950 px-4 py-6">
        <div className="mb-8 px-2">
          <div className="text-lg font-semibold tracking-tight">
            Arsenal <span className="text-gunner">AutoCatch</span>
          </div>
          <div className="text-xs text-charcoal-400">Personal Account</div>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setPage(n.id)}
              className={`rounded-md px-3 py-2 text-left text-sm ${
                page === n.id ? 'bg-charcoal-800 font-medium text-white' : 'text-charcoal-400 hover:bg-charcoal-800 hover:text-white'
              }`}
            >
              {n.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto px-2 text-[11px] leading-relaxed text-charcoal-400">
          Never automates the Exchange. You log in and buy in your own browser.
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto px-8 py-6">
        {error && <div className="mb-4 rounded-md border border-gunner bg-gunner/10 px-4 py-3 text-sm">Something went wrong: {error}</div>}
        {!data ? (
          <div className="text-charcoal-400">Loading…</div>
        ) : page === 'dashboard' ? (
          <Dashboard data={data} goTo={setPage} reload={reload} />
        ) : page === 'matches' ? (
          <MatchesPage data={data} reload={reload} />
        ) : page === 'blocks' ? (
          <BlockMapPage state={data.state} reload={reload} />
        ) : (
          <SettingsPage state={data.state} reload={reload} />
        )}
      </main>
    </div>
  )
}
