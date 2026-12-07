// The small, fixed list of requests the screens may send to the background part.
import { contextBridge, ipcRenderer } from 'electron'
import type { AllowedLinkKey } from '../shared/constants'
import type {
  AppNotification,
  AppState,
  CategoryId,
  Match,
  MatchInput,
  Preferences,
  Profile,
  SaleWindowInput,
  TicketCheck,
  TicketInput
} from '../shared/types'

const api = {
  getState: (): Promise<AppState> => ipcRenderer.invoke('state:get'),
  saveProfile: (p: Profile): Promise<void> => ipcRenderer.invoke('profile:save', p),
  savePreferences: (p: Preferences): Promise<void> => ipcRenderer.invoke('preferences:save', p),
  setCategoryAccepted: (id: CategoryId, accepted: boolean): Promise<void> => ipcRenderer.invoke('category:setAccepted', id, accepted),
  updateBlock: (block: string, change: { categoryId?: CategoryId | null; verified?: boolean }): Promise<void> =>
    ipcRenderer.invoke('block:update', block, change),
  openLink: (key: AllowedLinkKey): Promise<void> => ipcRenderer.invoke('link:open', key),
  listMatches: (): Promise<Match[]> => ipcRenderer.invoke('matches:list'),
  saveMatch: (m: MatchInput, id?: number): Promise<number> => ipcRenderer.invoke('match:save', m, id),
  deleteMatch: (id: number): Promise<void> => ipcRenderer.invoke('match:delete', id),
  addSaleWindow: (w: SaleWindowInput): Promise<number> => ipcRenderer.invoke('saleWindow:add', w),
  deleteSaleWindow: (id: number): Promise<void> => ipcRenderer.invoke('saleWindow:delete', id),
  submitTicket: (t: TicketInput): Promise<TicketCheck> => ipcRenderer.invoke('ticket:submit', t),
  listTickets: (): Promise<TicketCheck[]> => ipcRenderer.invoke('tickets:list'),
  listNotifications: (): Promise<AppNotification[]> => ipcRenderer.invoke('notifications:list'),
  markNotificationsRead: (ids: number[]): Promise<void> => ipcRenderer.invoke('notifications:markRead', ids),
  testNotification: (): Promise<void> => ipcRenderer.invoke('notifications:test'),
  getOpenAtLogin: (): Promise<boolean> => ipcRenderer.invoke('app:getOpenAtLogin'),
  setOpenAtLogin: (on: boolean): Promise<void> => ipcRenderer.invoke('app:setOpenAtLogin', on),
  /** Called when new reminders or alerts arrive, so the screen can refresh. Returns a function that stops listening. */
  onDataChanged: (fn: () => void): (() => void) => {
    const listener = () => fn()
    ipcRenderer.on('data:changed', listener)
    return () => ipcRenderer.removeListener('data:changed', listener)
  }
}

export type AutocatchApi = typeof api
contextBridge.exposeInMainWorld('autocatch', api)
