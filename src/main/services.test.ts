import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from './db/database'
import { reminderTick, submitTicket } from './services'

const dirs: string[] = []
const tempPath = () => {
  const d = mkdtempSync(join(tmpdir(), 'autocatch-svc-'))
  dirs.push(d)
  return join(d, 't.db')
}
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

async function setup(path = tempPath()) {
  const db = openDatabase(path)
  await db.seedIfEmpty()
  return { db, path }
}

const sent: string[] = []
const notify = (title: string) => void sent.push(title)

describe('ticket checks', () => {
  it('an eligible ticket is saved and notifies once, never twice', async () => {
    sent.length = 0
    const { db } = await setup()
    const matchId = await db.saveMatch({ opponent: 'Chelsea', competition: 'Premier League', venue: 'Emirates Stadium', kickoffAt: '2026-12-27T16:30:00.000Z', budgetPence: null, notes: '' })
    const input = { matchId, block: '17', row: '20', seat: '349', price: '85', quantity: 1 }
    const first = await submitTicket(db, input, notify)
    expect(first.status).toBe('ELIGIBLE')
    expect(first.categoryName).toBe('Longside Lower Central')
    const again = await submitTicket(db, { ...input, row: '20 ' }, notify)
    expect(again.duplicate).toBe(true)
    expect(sent).toEqual(['ARSENAL TICKET MATCH'])
    expect((await db.listNotifications()).length).toBe(1)
    expect((await db.listTickets()).length).toBe(1)
    db.close()
  })

  it('rejected and unknown tickets are logged but do not notify', async () => {
    sent.length = 0
    const { db } = await setup()
    expect((await submitTicket(db, { matchId: null, block: '112', row: '15', seat: '1', price: '110', quantity: 1 }, notify)).status).toBe('REJECTED')
    expect((await submitTicket(db, { matchId: null, block: 'B62', row: '1', seat: '1', price: '75', quantity: 1 }, notify)).status).toBe('NEEDS_VERIFICATION')
    expect(sent).toEqual([])
    expect((await db.listTickets()).length).toBe(2)
    db.close()
  })

  it('a match budget overrides £100', async () => {
    const { db } = await setup()
    const matchId = await db.saveMatch({ opponent: 'Spurs', competition: 'Premier League', venue: 'Emirates Stadium', kickoffAt: '2027-01-10T16:30:00.000Z', budgetPence: 15000, notes: '' })
    expect((await submitTicket(db, { matchId, block: '9', row: '1', seat: '1', price: '120', quantity: 1 }, notify)).status).toBe('ELIGIBLE')
    db.close()
  })
})

describe('reminder clock', () => {
  it('fires on time, once, and not again after the app restarts', async () => {
    sent.length = 0
    const { db, path } = await setup()
    const matchId = await db.saveMatch({ opponent: 'Chelsea', competition: 'Premier League', venue: 'Emirates Stadium', kickoffAt: '2026-12-27T16:30:00.000Z', budgetPence: null, notes: '' })
    await db.addSaleWindow({ matchId, kind: 'Ticket Exchange', opensAt: '2026-12-20T10:00:00.000Z', closesAt: null, sourceNote: 'Arsenal email' })
    expect(await reminderTick(db, new Date('2026-12-20T09:29:00.000Z'), notify)).toBe(0)
    expect(await reminderTick(db, new Date('2026-12-20T09:30:05.000Z'), notify)).toBe(1)
    expect(await reminderTick(db, new Date('2026-12-20T09:30:20.000Z'), notify)).toBe(0)
    db.close()

    const reopened = openDatabase(path)
    expect(await reminderTick(reopened, new Date('2026-12-20T09:31:00.000Z'), notify)).toBe(0)
    expect(await reminderTick(reopened, new Date('2026-12-20T09:55:00.000Z'), notify)).toBe(1)
    expect(sent).toEqual(['Arsenal vs Chelsea: Ticket Exchange opens in 30 minutes', 'Arsenal vs Chelsea: Ticket Exchange opens in 5 minutes'])
    expect((await reopened.listNotifications()).length).toBe(2)
    reopened.close()
  })

  it('deleting a match deletes its sale windows', async () => {
    const { db } = await setup()
    const matchId = await db.saveMatch({ opponent: 'X', competition: 'FA Cup', venue: 'Emirates Stadium', kickoffAt: '2027-01-01T15:00:00.000Z', budgetPence: null, notes: '' })
    await db.addSaleWindow({ matchId, kind: 'General sale', opensAt: '2026-12-30T10:00:00.000Z', closesAt: null, sourceNote: '' })
    await db.deleteMatch(matchId)
    expect(await db.listMatches()).toEqual([])
    db.close()
  })
})
