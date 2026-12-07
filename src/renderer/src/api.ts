import type { AutocatchApi } from '../../preload/index'

declare global {
  interface Window {
    autocatch: AutocatchApi
  }
}

export const api = window.autocatch
