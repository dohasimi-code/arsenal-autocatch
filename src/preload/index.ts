// The small, fixed list of requests the screens may send to the background part.
import { contextBridge, ipcRenderer } from 'electron'
import type { AllowedLinkKey } from '../shared/constants'
import type { AppState, CategoryId, Preferences, Profile } from '../shared/types'

const api = {
  getState: (): Promise<AppState> => ipcRenderer.invoke('state:get'),
  saveProfile: (p: Profile): Promise<void> => ipcRenderer.invoke('profile:save', p),
  savePreferences: (p: Preferences): Promise<void> => ipcRenderer.invoke('preferences:save', p),
  setCategoryAccepted: (id: CategoryId, accepted: boolean): Promise<void> => ipcRenderer.invoke('category:setAccepted', id, accepted),
  updateBlock: (block: string, change: { categoryId?: CategoryId | null; verified?: boolean }): Promise<void> =>
    ipcRenderer.invoke('block:update', block, change),
  openLink: (key: AllowedLinkKey): Promise<void> => ipcRenderer.invoke('link:open', key)
}

export type AutocatchApi = typeof api
contextBridge.exposeInMainWorld('autocatch', api)
