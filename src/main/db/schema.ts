// Database tables, described for Drizzle. The SQL that creates them is in migrations.ts.
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const profile = sqliteTable('profile', {
  id: integer('id').primaryKey(),
  name: text('name').notNull().default(''),
  membershipReference: text('membership_reference').notNull().default(''),
  createdAt: text('created_at').notNull()
})

export const preferences = sqliteTable('preferences', {
  id: integer('id').primaryKey(),
  maxPricePence: integer('max_price_pence').notNull(),
  requiredTicketCount: integer('required_ticket_count').notNull(),
  acceptLower: integer('accept_lower', { mode: 'boolean' }).notNull(),
  acceptUpper: integer('accept_upper', { mode: 'boolean' }).notNull(),
  anyRow: integer('any_row', { mode: 'boolean' }).notNull(),
  soundOn: integer('sound_on', { mode: 'boolean' }).notNull()
})

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  tier: text('tier').notNull(),
  accepted: integer('accepted', { mode: 'boolean' }).notNull(),
  sortOrder: integer('sort_order').notNull()
})

export const blockMap = sqliteTable('block_map', {
  block: text('block').primaryKey(),
  stand: text('stand').notNull(),
  tier: text('tier').notNull(),
  categoryId: text('category_id'),
  verified: integer('verified', { mode: 'boolean' }).notNull(),
  note: text('note').notNull().default('')
})

// Tables below are created now and used from Phase 2 onwards.
export const matches = sqliteTable('matches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  opponent: text('opponent').notNull(),
  competition: text('competition').notNull(),
  venue: text('venue').notNull(),
  kickoffAt: text('kickoff_at').notNull(),
  budgetPence: integer('budget_pence'),
  exchangeUrl: text('exchange_url'),
  notes: text('notes').notNull().default('')
})

export const saleWindows = sqliteTable('sale_windows', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  matchId: integer('match_id').notNull(),
  kind: text('kind').notNull(),
  opensAt: text('opens_at').notNull(),
  closesAt: text('closes_at'),
  sourceNote: text('source_note').notNull().default('')
})

export const ticketChecks = sqliteTable('ticket_checks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  matchId: integer('match_id'),
  source: text('source').notNull(),
  block: text('block'),
  row: text('row'),
  seat: text('seat'),
  pricePence: integer('price_pence'),
  quantity: integer('quantity'),
  categoryId: text('category_id'),
  status: text('status').notNull(),
  reason: text('reason').notNull(),
  confidence: real('confidence').notNull(),
  fingerprint: text('fingerprint').notNull().unique(),
  createdAt: text('created_at').notNull()
})

export const notifications = sqliteTable('notifications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind').notNull(),
  ticketCheckId: integer('ticket_check_id'),
  saleWindowId: integer('sale_window_id'),
  title: text('title').notNull(),
  body: text('body').notNull(),
  read: integer('read', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull()
})

export const firedReminders = sqliteTable('fired_reminders', {
  key: text('key').primaryKey(),
  firedAt: text('fired_at').notNull()
})
