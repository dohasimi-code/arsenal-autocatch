// The background part of the app: owns the window, the database and the "open in browser" action.
// COMPLIANCE: this file must never load, fetch or automate any Arsenal or eticketing page.
// The only way the app reaches those sites is shell.openExternal(), which opens YOUR browser.
import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { ALLOWED_LINKS, type AllowedLinkKey } from '../shared/constants'
import type { CategoryId, Preferences, Profile } from '../shared/types'
import { openDatabase, type AppDatabase, type BlockChange } from './db/database'

let db: AppDatabase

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
  win.once('ready-to-show', () => win.show())
  // The app window never navigates away or opens pop-ups.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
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
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => db?.close())
