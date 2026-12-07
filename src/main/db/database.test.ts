import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from './database'

const dirs: string[] = []
const tempDbPath = () => {
  const d = mkdtempSync(join(tmpdir(), 'autocatch-'))
  dirs.push(d)
  return join(d, 'test.db')
}
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

describe('local database', () => {
  it('creates and fills itself on first start', async () => {
    const db = openDatabase(tempDbPath())
    await db.seedIfEmpty()
    const s = await db.getState()
    expect(s.categories).toHaveLength(6)
    expect(s.preferences.maxPricePence).toBe(10000)
    expect(s.blocks.length).toBe(76)
    db.close()
  })

  it('does not seed twice', async () => {
    const path = tempDbPath()
    const db = openDatabase(path)
    await db.seedIfEmpty()
    await db.seedIfEmpty()
    expect((await db.getState()).blocks.length).toBe(76)
    db.close()
  })

  it('keeps your changes after the app is closed and reopened', async () => {
    const path = tempDbPath()
    const a = openDatabase(path)
    await a.seedIfEmpty()
    await a.saveProfile({ name: 'Donald', membershipReference: 'local-label' })
    await a.savePreferences({ ...(await a.getState()).preferences, maxPricePence: 9000, acceptUpper: false })
    await a.setCategoryAccepted('shortside_upper', false)
    await a.updateBlock('28', { categoryId: 'shortside_lower', verified: true })
    a.close()

    const b = openDatabase(path)
    await b.seedIfEmpty()
    const s = await b.getState()
    expect(s.profile.name).toBe('Donald')
    expect(s.preferences.maxPricePence).toBe(9000)
    expect(s.preferences.acceptUpper).toBe(false)
    expect(s.categories.find((c) => c.id === 'shortside_upper')!.accepted).toBe(false)
    expect(s.blocks.find((x) => x.block === '28')).toMatchObject({ categoryId: 'shortside_lower', verified: true })
    b.close()
  })

  it('two quick block edits never undo each other', async () => {
    const db = openDatabase(tempDbPath())
    await db.seedIfEmpty()
    await Promise.all([db.updateBlock('28', { categoryId: 'shortside_lower' }), db.updateBlock('28', { verified: true })])
    expect((await db.getState()).blocks.find((x) => x.block === '28')).toMatchObject({ categoryId: 'shortside_lower', verified: true })
    db.close()
  })

  it('refuses a negative budget', async () => {
    const db = openDatabase(tempDbPath())
    await db.seedIfEmpty()
    const p = (await db.getState()).preferences
    await expect(db.savePreferences({ ...p, maxPricePence: -1 })).rejects.toThrow()
    db.close()
  })
})
