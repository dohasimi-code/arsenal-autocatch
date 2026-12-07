// The background part of the app: owns the window, the database and the "open in browser" action.
// COMPLIANCE: this file must never load, fetch or automate any Arsenal or eticketing page.
// The only way the app reaches those sites is shell.openExternal(), which opens YOUR browser.
import { app, BrowserWindow, ipcMain, Notification, powerMonitor, shell } from 'electron'
import { join } from 'node:path'
import { ALLOWED_LINKS, type AllowedLinkKey } from '../shared/constants'
import type { CategoryId, MatchInput, Preferences, Profile, SaleWindowInput, TicketInput } from '../shared/types'
import { openDatabase, type AppDatabase, type BlockChange } from './db/database'
import { reminderTick, submitTicket } from './services'

let db: AppDatabase
let mainWindow: BrowserWindow | null = null

const CATEGORY_IDS: CategoryId[] = [
  'shortside_lower',
  'shortside_upper',
  'longside_lower',
  'longside_lower_central',
  'longside_upper',
  'longside_upper_central'
]

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#141416',
    title: 'Arsenal AutoCatch',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  mainWindow = win
  win.on('closed', () => (mainWindow = null))
  win.once('ready-to-show', () => win.show())
  // The app window never navigates away or opens pop-ups.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

const SALE_KINDS = ['Ballot', 'Ticket Exchange', 'General sale', 'Other']
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0

/** Shows a desktop notification. Sound follows your preference. Clicking it brings the app forward. */
async function notify(title: string, body: string): Promise<void> {
  const { preferences } = await db.getState()
  const n = new Notification({ title, body, silent: !preferences.soundOn })
  n.on('click', () => {
    if (!mainWindow) createWindow()
    mainWindow?.show()
    mainWindow?.focus()
  })
  n.show()
  mainWindow?.webContents.send('data:changed')
}

function startReminderClock(): void {
  const tick = () => void reminderTick(db, new Date(), (t, b) => void notify(t, b)).catch((e) => console.error('reminder tick failed', e))
  tick()
  setInterval(tick, 15_000)
  powerMonitor.on('resume', tick)
}

function validMatch(m: MatchInput): boolean {
  return (
    isStr(m?.opponent, 80) && m.opponent.trim() !== '' && isStr(m.competition, 80) && isStr(m.venue, 80) && isIso(m.kickoffAt) &&
    (m.budgetPence === null || (Number.isInteger(m.budgetPence) && m.budgetPence >= 0)) && isStr(m.notes, 2000)
  )
}

const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
const isStr = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max

function registerHandlers(): void {
  ipcMain.handle('state:get', () => db.getState())

  ipcMain.handle('profile:save', (_e, p: Profile) => {
    if (!isStr(p?.name, 100) || !isStr(p?.membershipReference, 100)) throw new Error('Invalid profile')
    return db.saveProfile({ name: p.name.trim(), membershipReference: p.membershipReference.trim() })
  })

  ipcMain.handle('preferences:save', (_e, p: Preferences) => {
    const ok =
      Number.isInteger(p?.maxPricePence) && p.maxPricePence >= 0 && p.maxPricePence <= 100_000_00 &&
      p.requiredTicketCount === 1 && isBool(p.acceptLower) && isBool(p.acceptUpper) && p.anyRow === true && isBool(p.soundOn)
    if (!ok) throw new Error('Invalid preferences')
    return db.savePreferences(p)
  })

  ipcMain.handle('category:setAccepted', (_e, id: CategoryId, accepted: boolean) => {
    if (!CATEGORY_IDS.includes(id) || !isBool(accepted)) throw new Error('Invalid category change')
    return db.setCategoryAccepted(id, accepted)
  })

  ipcMain.handle('block:update', (_e, block: string, change: BlockChange) => {
    const c = change ?? {}
    const okCat = c.categoryId === undefined || c.categoryId === null || CATEGORY_IDS.includes(c.categoryId)
    const okVer = c.verified === undefined || isBool(c.verified)
    if (!isStr(block, 10) || !okCat || !okVer) throw new Error('Invalid block change')
    return db.updateBlock(block, change)
  })

  ipcMain.handle('matches:list', () => db.listMatches())
  ipcMain.handle('match:save', (_e, m: MatchInput, id?: number) => {
    if (!validMatch(m) || (id !== undefined && !isId(id))) throw new Error('Invalid match')
    return db.saveMatch({ ...m, opponent: m.opponent.trim() }, id)
  })
  ipcMain.handle('match:delete', (_e, id: number) => {
    if (!isId(id)) throw new Error('Invalid match')
    return db.deleteMatch(id)
  })
  ipcMain.handle('saleWindow:add', (_e, w: SaleWindowInput) => {
    const ok = isId(w?.matchId) && SALE_KINDS.includes(w.kind) && isIso(w.opensAt) && (w.closesAt === null || isIso(w.closesAt)) && isStr(w.sourceNote, 300)
    if (!ok) throw new Error('Invalid sale window')
    return db.addSaleWindow(w)
  })
  ipcMain.handle('saleWindow:delete', (_e, id: number) => {
    if (!isId(id)) throw new Error('Invalid sale window')
    return db.deleteSaleWindow(id)
  })
  ipcMain.handle('ticket:submit', (_e, t: TicketInput) => {
    const ok = (t?.matchId === null || isId(t?.matchId)) && isStr(t.block, 10) && isStr(t.row, 10) && isStr(t.seat, 10) && isStr(t.price, 20) &&
      Number.isInteger(t.quantity) && t.quantity >= 1 && t.quantity <= 20
    if (!ok) throw new Error('Invalid ticket')
    return submitTicket(db, t, (title, body) => void notify(title, body))
  })
  ipcMain.handle('tickets:list', () => db.listTickets())
  ipcMain.handle('notifications:list', () => db.listNotifications())
  ipcMain.handle('notifications:markRead', (_e, ids: number[]) => {
    if (!Array.isArray(ids) || !ids.every(isId)) throw new Error('Invalid ids')
    return db.markNotificationsRead(ids)
  })
  ipcMain.handle('notifications:test', () => notify('Test reminder', 'This is how reminders will look and sound.'))
  ipcMain.handle('app:getOpenAtLogin', () => app.getLoginItemSettings().openAtLogin)
  ipcMain.handle('app:setOpenAtLogin', (_e, on: boolean) => {
    if (!isBool(on)) throw new Error('Invalid value')
    app.setLoginItemSettings({ openAtLogin: on })
  })

  ipcMain.handle('link:open', (_e, key: AllowedLinkKey) => {
    const url = ALLOWED_LINKS[key]
    if (!url) throw new Error('Link not allowed')
    return shell.openExternal(url)
  })
}

app.whenReady().then(async () => {
  db = openDatabase(join(app.getPath('userData'), 'autocatch.db'))
  await db.seedIfEmpty()
  registerHandlers()
  createWindow()
  startReminderClock()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// On a Mac, closing the window keeps the app (and its reminder clock) running. Quit with Cmd+Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => db?.close())
