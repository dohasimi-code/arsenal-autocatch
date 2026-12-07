// Guards the compliance rule: the app must never fetch, load, scrape or automate Arsenal pages.
// If someone adds code that does, this test fails.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..')
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return files(p)
    return /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts') ? [p] : []
  })

const FORBIDDEN: [RegExp, string][] = [
  [/\bfetch\s*\(/, 'network fetch'],
  [/XMLHttpRequest/, 'network request'],
  [/\bnet\.request\b/, 'Electron network request'],
  [/from ['"](node:)?(https?|net|tls)['"]/, 'Node network module'],
  [/BrowserView|WebContentsView|<webview/, 'embedded web page'],
  [/executeJavaScript|sendInputEvent|debugger\.attach/, 'page automation'],
  [/puppeteer|playwright|selenium/i, 'browser automation library']
]

describe('compliance: no scraping, monitoring or automation', () => {
  for (const file of files(SRC)) {
    it(`${file.replace(SRC, 'src')} uses no network or automation APIs`, () => {
      const code = readFileSync(file, 'utf8')
      for (const [re, what] of FORBIDDEN) expect(code, `${what} found`).not.toMatch(re)
    })
  }

  it('Arsenal and eticketing addresses appear only in the allowed-links list', () => {
    for (const file of files(SRC)) {
      if (file.endsWith('constants.ts')) continue
      expect(readFileSync(file, 'utf8')).not.toMatch(/eticketing\.co\.uk|arsenal\.com/)
    }
  })

  it('the window only ever loads the app itself', () => {
    const main = readFileSync(join(SRC, 'main', 'index.ts'), 'utf8')
    const loads = main.match(/loadURL\(([^)]*)\)/g) ?? []
    expect(loads).toEqual(["loadURL(process.env['ELECTRON_RENDERER_URL'])"])
  })
})
