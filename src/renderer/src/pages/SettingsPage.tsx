import { useEffect, useState } from 'react'
import { formatPence, parsePricePence } from '../../../shared/rules/money'
import type { AppState, Preferences } from '../../../shared/types'
import { api } from '../api'
import { Card, Toggle } from '../components/ui'

export default function SettingsPage({ state, reload }: { state: AppState; reload: () => Promise<void> }) {
  const [name, setName] = useState(state.profile.name)
  const [ref, setRef] = useState(state.profile.membershipReference)
  const [price, setPrice] = useState((state.preferences.maxPricePence / 100).toFixed(2))
  const [saved, setSaved] = useState<string | null>(null)
  const [openAtLogin, setOpenAtLogin] = useState(false)

  useEffect(() => {
    void api.getOpenAtLogin().then(setOpenAtLogin)
  }, [])

  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(null), 2000)
    return () => clearTimeout(t)
  }, [saved])

  const pricePence = parsePricePence(price)

  async function savePrefs(change: Partial<Preferences>) {
    await api.savePreferences({ ...state.preferences, ...change })
    await reload()
    setSaved('Preferences saved')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Preferences</h1>
        {saved && <span className="text-sm text-ok">✓ {saved}</span>}
      </header>

      <Card title="Ticket rules">
        <div className="flex items-end gap-3">
          <label className="text-sm">
            <div className="mb-1 text-charcoal-400">Maximum price per ticket (£, including any fee)</div>
            <input value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Maximum price" className="w-40" />
          </label>
          <button
            disabled={pricePence === null || pricePence === state.preferences.maxPricePence}
            onClick={() => pricePence !== null && void savePrefs({ maxPricePence: pricePence })}
            className="rounded-md bg-gunner px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Save
          </button>
          {pricePence === null && <span className="text-sm text-warn">Enter a number like 100 or 99.50</span>}
        </div>
        <p className="mt-2 text-xs text-charcoal-400">
          Currently {formatPence(state.preferences.maxPricePence)}. A ticket at exactly this price is accepted.
        </p>
        <div className="mt-4 divide-y divide-charcoal-700">
          <Toggle label="Lower tier" checked={state.preferences.acceptLower} onChange={(v) => void savePrefs({ acceptLower: v })} />
          <Toggle label="Upper tier" checked={state.preferences.acceptUpper} onChange={(v) => void savePrefs({ acceptUpper: v })} />
          <Toggle label="Sound with alerts" checked={state.preferences.soundOn} onChange={(v) => void savePrefs({ soundOn: v })} />
        </div>
        <p className="mt-3 text-xs text-charcoal-400">Number of tickets: 1 (fixed). Rows: any row is accepted.</p>
      </Card>

      <Card title="Reminders">
        <div className="divide-y divide-charcoal-700">
          <Toggle
            label="Open AutoCatch when I log in to my Mac (so reminders never miss)"
            checked={openAtLogin}
            onChange={async (v) => {
              await api.setOpenAtLogin(v)
              setOpenAtLogin(await api.getOpenAtLogin())
              setSaved('Saved')
            }}
          />
        </div>
        <p className="mt-2 text-xs text-charcoal-400">
          Reminders only work while the app is running. Closing the window keeps it running; Cmd+Q quits it.
        </p>
        <button onClick={() => void api.testNotification()} className="mt-3 rounded-md bg-charcoal-600 px-3 py-1.5 text-sm hover:bg-charcoal-400/40">
          Send a test notification
        </button>
        <p className="mt-2 text-xs text-charcoal-400">
          If nothing appears, allow notifications in System Settings → Notifications → Arsenal AutoCatch.
        </p>
      </Card>

      <Card title="Accepted categories">
        <div className="divide-y divide-charcoal-700">
          {state.categories.map((c) => (
            <Toggle
              key={c.id}
              label={`${c.name}  ·  ${c.tier} tier`}
              checked={c.accepted}
              onChange={async (v) => {
                await api.setCategoryAccepted(c.id, v)
                await reload()
                setSaved('Category saved')
              }}
            />
          ))}
        </div>
      </Card>

      <Card title="Profile">
        <div className="grid grid-cols-2 gap-4">
          <label className="text-sm">
            <div className="mb-1 text-charcoal-400">Your name</div>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full" />
          </label>
          <label className="text-sm">
            <div className="mb-1 text-charcoal-400">Membership label (optional, stays on this Mac)</div>
            <input value={ref} onChange={(e) => setRef(e.target.value)} className="w-full" />
          </label>
        </div>
        <button
          onClick={async () => {
            await api.saveProfile({ name, membershipReference: ref })
            await reload()
            setSaved('Profile saved')
          }}
          className="mt-4 rounded-md bg-gunner px-4 py-2 text-sm font-semibold"
        >
          Save profile
        </button>
        <p className="mt-3 text-xs text-charcoal-400">Never enter your Arsenal password here. The app does not need it.</p>
      </Card>

      <p className="text-xs text-charcoal-400">Your data file: {state.databasePath}</p>
    </div>
  )
}
