// Opens the local SQLite file and gives the rest of the app simple, typed functions.
// Uses SQLite built into Electron (node:sqlite), so there is no native module to compile.
import { DatabaseSync } from 'node:sqlite'
import { asc, desc, eq, inArray } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/sqlite-proxy'
import { DRAFT_BLOCK_MAP } from '../../shared/blockMapSeed'
import { DEFAULT_CATEGORIES, DEFAULT_PREFERENCES, DEFAULT_PROFILE } from '../../shared/constants'
import type {
  AppNotification,
  AppState,
  BlockEntry,
  Category,
  CategoryId,
  Match,
  MatchInput,
  Preferences,
  Profile,
  SaleWindowInput,
  SaleWindowKind,
  TicketCheck,
  Tier
} from '../../shared/types'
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

  // ----- Matches and sale windows -----

  async function listMatches(): Promise<Match[]> {
    const ms = await db.select().from(schema.matches).orderBy(asc(schema.matches.kickoffAt))
    const ws = await db.select().from(schema.saleWindows).orderBy(asc(schema.saleWindows.opensAt))
    return ms.map((m) => ({
      ...m,
      saleWindows: ws
        .filter((w) => w.matchId === m.id)
        .map((w) => ({ ...w, kind: w.kind as SaleWindowKind, sourceNote: w.sourceNote ?? '' }))
    }))
  }

  async function saveMatch(input: MatchInput, id?: number): Promise<number> {
    if (id) {
      await db.update(schema.matches).set(input).where(eq(schema.matches.id, id))
      return id
    }
    const [row] = await db.insert(schema.matches).values(input).returning({ id: schema.matches.id })
    return row.id
  }

  async function deleteMatch(id: number): Promise<void> {
    await db.delete(schema.matches).where(eq(schema.matches.id, id))
  }

  async function addSaleWindow(input: SaleWindowInput): Promise<number> {
    const [row] = await db.insert(schema.saleWindows).values(input).returning({ id: schema.saleWindows.id })
    return row.id
  }

  async function deleteSaleWindow(id: number): Promise<void> {
    await db.delete(schema.saleWindows).where(eq(schema.saleWindows.id, id))
  }

  // ----- Reminders -----

  async function firedReminderKeys(): Promise<Set<string>> {
    const rows = await db.select({ key: schema.firedReminders.key }).from(schema.firedReminders)
    return new Set(rows.map((r) => r.key))
  }

  async function markRemindersFired(keys: string[]): Promise<void> {
    if (keys.length === 0) return
    await db.insert(schema.firedReminders).values(keys.map((key) => ({ key, firedAt: now() }))).onConflictDoNothing()
  }

  // ----- Ticket log -----

  type TicketRecord = Omit<TicketCheck, 'id' | 'createdAt' | 'categoryName' | 'duplicate'> & {
    categoryId: CategoryId | null
    confidence: number
    fingerprint: string
    source: 'typed' | 'paste' | 'screenshot'
  }

  /** Saves a ticket check. If the same ticket was entered before, returns the earlier one marked duplicate. */
  async function recordTicket(t: TicketRecord): Promise<TicketCheck> {
    const [existing] = await db.select().from(schema.ticketChecks).where(eq(schema.ticketChecks.fingerprint, t.fingerprint))
    if (existing) return { ...(await toTicket(existing)), duplicate: true }
    const [row] = await db.insert(schema.ticketChecks).values({ ...t, createdAt: now() }).returning()
    return toTicket(row)
  }

  async function listTickets(limit = 20): Promise<TicketCheck[]> {
    const rows = await db.select().from(schema.ticketChecks).orderBy(desc(schema.ticketChecks.id)).limit(limit)
    return Promise.all(rows.map(toTicket))
  }

  async function toTicket(r: typeof schema.ticketChecks.$inferSelect): Promise<TicketCheck> {
    const cats = await db.select().from(schema.categories)
    return {
      id: r.id,
      matchId: r.matchId,
      block: r.block ?? '',
      row: r.row ?? '',
      seat: r.seat ?? '',
      pricePence: r.pricePence,
      quantity: r.quantity,
      categoryName: cats.find((c) => c.id === r.categoryId)?.name ?? null,
      status: r.status as TicketCheck['status'],
      reason: r.reason,
      createdAt: r.createdAt
    }
  }

  // ----- Notification history -----

  async function addNotification(n: { kind: 'reminder' | 'ticket'; title: string; body: string; ticketCheckId?: number; saleWindowId?: number }): Promise<void> {
    await db.insert(schema.notifications).values({ ...n, read: false, createdAt: now() })
  }

  async function listNotifications(limit = 30): Promise<AppNotification[]> {
    const rows = await db.select().from(schema.notifications).orderBy(desc(schema.notifications.id)).limit(limit)
    return rows.map((r) => ({ id: r.id, kind: r.kind as AppNotification['kind'], title: r.title, body: r.body, read: r.read, createdAt: r.createdAt }))
  }

  async function markNotificationsRead(ids: number[]): Promise<void> {
    if (ids.length === 0) return
    await db.update(schema.notifications).set({ read: true }).where(inArray(schema.notifications.id, ids))
  }

  return {
    seedIfEmpty,
    getState,
    saveProfile,
    savePreferences,
    setCategoryAccepted,
    updateBlock,
    listMatches,
    saveMatch,
    deleteMatch,
    addSaleWindow,
    deleteSaleWindow,
    firedReminderKeys,
    markRemindersFired,
    recordTicket,
    listTickets,
    addNotification,
    listNotifications,
    markNotificationsRead,
    close: () => raw.close()
  }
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
