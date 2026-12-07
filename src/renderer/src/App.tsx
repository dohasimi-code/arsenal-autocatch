import { useCallback, useEffect, useState } from 'react'
import type { AppState } from '../../shared/types'
import { api } from './api'
import BlockMapPage from './pages/BlockMapPage'
import Dashboard from './pages/Dashboard'
import SettingsPage from './pages/SettingsPage'

type Page = 'dashboard' | 'blocks' | 'settings'

const NAV: { id: Page; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'blocks', label: 'Block Map' },
  { id: 'settings', label: 'Preferences' }
]

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [state, setState] = useState<AppState | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setState(await api.getState())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    void reload()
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
        {!state ? (
          <div className="text-charcoal-400">Loading…</div>
        ) : page === 'dashboard' ? (
          <Dashboard state={state} goTo={setPage} />
        ) : page === 'blocks' ? (
          <BlockMapPage state={state} reload={reload} />
        ) : (
          <SettingsPage state={state} reload={reload} />
        )}
      </main>
    </div>
  )
}
