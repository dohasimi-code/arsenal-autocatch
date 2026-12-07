// Screen check: starts the built app, clicks through every screen and saves screenshots.
// Run with: npm run build && npm run smoke   (uses a throwaway data folder, never your real data)
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright-core'

const shots = join(process.cwd(), 'e2e', 'screenshots')
mkdirSync(shots, { recursive: true })
const userData = mkdtempSync(join(tmpdir(), 'autocatch-smoke-'))
const fail = (m) => { console.error('FAIL:', m); process.exitCode = 1 }

const app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`, '--no-sandbox'] })
const win = await app.firstWindow()
await win.setViewportSize({ width: 1280, height: 820 })
await win.getByText('OPEN ARSENAL TICKET EXCHANGE').first().waitFor()

// Block lookup + eligibility
await win.getByLabel('Block number').fill('17')
await win.getByLabel('Price').fill('85')
if (!(await win.getByText('Longside Lower Central').first().isVisible())) fail('block 17 not classified')
if (!(await win.getByText('ELIGIBLE', { exact: true }).isVisible())) fail('£85 not eligible')
await win.screenshot({ path: join(shots, '1-dashboard-eligible.png') })

await win.getByLabel('Price').fill('110')
if (!(await win.getByText('Above maximum budget (£110.00 > £100.00).').isVisible())) fail('£110 not rejected')
await win.getByLabel('Block number').fill('B62')
if (!(await win.getByText(/Club Level/).isVisible())) fail('club level not unknown')
await win.screenshot({ path: join(shots, '2-dashboard-unknown.png') })

// Save a ticket to the log (no match yet)
await win.getByLabel('Block number').fill('17')
await win.getByLabel('Price').fill('85')
await win.getByLabel('Row').fill('20')
await win.getByRole('button', { name: 'Save to log' }).click()
await win.getByText('Saved: block 17').waitFor()

// Matches: add a fixture and a sale date 2 days ahead
await win.getByRole('button', { name: 'Matches', exact: true }).click()
await win.getByRole('button', { name: '+ Add match' }).click()
await win.getByLabel('Opponent').fill('Chelsea')
const pad = (n) => String(n).padStart(2, '0')
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
await win.getByLabel('Kick-off').fill(local(new Date(Date.now() + 9 * 86400_000)))
await win.getByLabel('Match budget').fill('120')
await win.getByRole('button', { name: 'Save match' }).click()
await win.getByText('Arsenal vs Chelsea').waitFor()
await win.getByRole('button', { name: '+ Add sale date' }).click()
await win.getByLabel('Opens').fill(local(new Date(Date.now() + 2 * 86400_000)))
await win.getByLabel('Source').fill('Arsenal email')
await win.getByRole('button', { name: 'Save sale date' }).click()
await win.getByText('(Arsenal email)').waitFor()
await win.screenshot({ path: join(shots, '5-matches.png') })

await win.getByRole('button', { name: 'Dashboard', exact: true }).click()
await win.getByText('Ticket Exchange · vs Chelsea').waitFor()
if (!(await win.getByText('in 2 days').first().isVisible())) fail('sale window not on dashboard')
await win.screenshot({ path: join(shots, '6-dashboard-phase2.png') })

// Block map: assign corner 28 and verify it
await win.getByRole('button', { name: 'Block Map', exact: true }).click()
await win.getByLabel('Show').selectOption('all')
await win.getByLabel('Category for block 28').selectOption('shortside_lower')
await win.getByLabel('Verified block 28').click()
await win.waitForFunction(() => document.querySelector('[aria-label="Verified block 28"]')?.checked === true)
await win.screenshot({ path: join(shots, '3-block-map.png') })

// Preferences: change budget
await win.getByRole('button', { name: 'Preferences', exact: true }).click()
await win.getByLabel('Maximum price').fill('90')
await win.getByRole('button', { name: 'Save', exact: true }).click()
await win.getByText('✓ Preferences saved').waitFor()
await win.screenshot({ path: join(shots, '4-preferences.png') })
await app.close()

// Reopen: changes must still be there
const app2 = await electron.launch({ args: ['.', `--user-data-dir=${userData}`, '--no-sandbox'] })
const win2 = await app2.firstWindow()
await win2.getByText('OPEN ARSENAL TICKET EXCHANGE').first().waitFor()
if (!(await win2.getByText('£90.00').isVisible())) fail('budget not kept after restart')
await win2.getByLabel('Block number').fill('28')
if (!(await win2.getByText('Shortside Lower', { exact: true }).isVisible())) fail('block 28 change not kept')
await app2.close()
console.log(process.exitCode ? 'Smoke test FAILED' : 'Smoke test passed')
