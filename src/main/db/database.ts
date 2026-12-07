// Opens the local SQLite file and gives the rest of the app simple, typed functions.
// Uses SQLite built into Electron (node:sqlite), so there is no native module to compile.
import { DatabaseSync } from 'node:sqlite'
import { asc, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/sqlite-proxy'
import { DRAFT_BLOCK_MAP } from '../../shared/blockMapSeed'
import { DEFAULT_CATEGORIES, DEFAULT_PREFERENCES, DEFAULT_PROFILE } from '../../shared/constants'
import type { AppState, BlockEntry, Category, CategoryId, Preferences, Profile, Tier } from '../../shared/types'
import { MIGRATIONS } from './migrations'
import * as schema from './schema'

export type BlockChange = { categoryId?: CategoryId | null; verified?: boolean }

export type AppDatabase = ReturnType<typeof openDatabase>

export function openDatabase(path: string) {
  const raw = new DatabaseSync(path)
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  migrate(raw)

  const db = drizzle(async (sql, params, method) => {
    const stmt = raw.prepare(sql)
    if (method === 'run') {
      stmt.run(...(params as never[]))
      return { rows: [] }
    }
    stmt.setReturnArrays(true)
    if (method === 'get') return { rows: (stmt.get(...(params as never[])) as unknown as unknown[]) ?? undefined }
    return { rows: stmt.all(...(params as never[])) as unknown as unknown[][] }
  }, { schema })

  const now = () => new Date().toISOString()

  async function seedIfEmpty(): Promise<void> {
    const existing = await db.select().from(schema.categories)
    if (existing.length > 0) return
    raw.exec('BEGIN')
    try {
      await db.insert(schema.profile).values({ id: 1, ...DEFAULT_PROFILE, createdAt: now() })
      await db.insert(schema.preferences).values({ id: 1, ...DEFAULT_PREFERENCES })
      await db.insert(schema.categories).values(DEFAULT_CATEGORIES)
      await db.insert(schema.blockMap).values(DRAFT_BLOCK_MAP)
      raw.exec('COMMIT')
    } catch (e) {
      raw.exec('ROLLBACK')
      throw e
    }
  }

  async function getState(): Promise<AppState> {
    const [p] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1))
    const [pr] = await db.select().from(schema.preferences).where(eq(schema.preferences.id, 1))
    const cats = await db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder))
    const blocks = await db.select().from(schema.blockMap)
    blocks.sort((a, b) => Number(a.block) - Number(b.block))
    return {
      profile: { name: p.name, membershipReference: p.membershipReference },
      preferences: {
        maxPricePence: pr.maxPricePence,
        requiredTicketCount: pr.requiredTicketCount,
        acceptLower: pr.acceptLower,
        acceptUpper: pr.acceptUpper,
        anyRow: pr.anyRow,
        soundOn: pr.soundOn
      },
      categories: cats.map((c) => ({ ...c, id: c.id as CategoryId, tier: c.tier as Tier })) as Category[],
      blocks: blocks.map((b) => ({ ...b, tier: b.tier as Tier, categoryId: b.categoryId as CategoryId | null })) as BlockEntry[],
      databasePath: path
    }
  }

  async function saveProfile(p: Profile): Promise<void> {
    await db.update(schema.profile).set({ name: p.name, membershipReference: p.membershipReference }).where(eq(schema.profile.id, 1))
  }

  async function savePreferences(p: Preferences): Promise<void> {
    await db.update(schema.preferences).set(p).where(eq(schema.preferences.id, 1))
  }

  async function setCategoryAccepted(id: CategoryId, accepted: boolean): Promise<void> {
    await db.update(schema.categories).set({ accepted }).where(eq(schema.categories.id, id))
  }

  /** Changes only the fields you pass, so two quick edits never undo each other. */
  async function updateBlock(block: string, change: BlockChange): Promise<void> {
    const set: BlockChange = {}
    if (change.categoryId !== undefined) set.categoryId = change.categoryId
    if (change.verified !== undefined) set.verified = change.verified
    if (Object.keys(set).length === 0) return
    await db.update(schema.blockMap).set(set).where(eq(schema.blockMap.block, block))
  }

  return { seedIfEmpty, getState, saveProfile, savePreferences, setCategoryAccepted, updateBlock, close: () => raw.close() }
}

function migrate(raw: DatabaseSync): void {
  const row = raw.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let v = row.user_version; v < MIGRATIONS.length; v++) {
    raw.exec('BEGIN')
    try {
      raw.exec(MIGRATIONS[v])
      raw.exec(`PRAGMA user_version = ${v + 1}`)
      raw.exec('COMMIT')
    } catch (e) {
      raw.exec('ROLLBACK')
      throw e
    }
  }
}
