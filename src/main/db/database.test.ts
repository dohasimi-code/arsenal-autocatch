import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase } from './database'
import { MIGRATIONS } from './migrations'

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

  it('upgrades a Phase 1 database without losing your block checks', async () => {
    const path = tempDbPath()
    const v1 = new DatabaseSync(path)
    v1.exec(MIGRATIONS[0])
    v1.exec('PRAGMA user_version = 1')
    v1.exec("INSERT INTO categories VALUES ('shortside_lower','Shortside Lower','Lower',1,1)")
    v1.exec("INSERT INTO block_map VALUES ('5','Corner','Lower','shortside_lower',1,'')")
    v1.exec("INSERT INTO matches (opponent, competition, venue, kickoff_at) VALUES ('Chelsea','PL','Emirates','2027-01-01T15:00:00Z')")
    v1.exec("INSERT INTO sale_windows (match_id, kind, opens_at, source_url) VALUES (1,'Ballot','2026-12-30T10:00:00Z','email')")
    v1.close()
    const b = openDatabase(path)
    await b.seedIfEmpty()
    const raw0 = new DatabaseSync(path)
    expect(raw0.prepare("SELECT verified, category_id FROM block_map WHERE block = '5'").get()).toEqual({ verified: 1, category_id: 'shortside_lower' })
    raw0.close()
    expect((await b.listMatches())[0].saleWindows[0].sourceNote).toBe('email')
    b.close()
    const raw = new DatabaseSync(path)
    expect((raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(MIGRATIONS.length)
    raw.close()
  })

  it('refuses a negative budget', async () => {
    const db = openDatabase(tempDbPath())
    await db.seedIfEmpty()
    const p = (await db.getState()).preferences
    await expect(db.savePreferences({ ...p, maxPricePence: -1 })).rejects.toThrow()
    db.close()
  })
})
