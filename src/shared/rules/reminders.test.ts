import { describe, expect, it } from 'vitest'
import type { Match } from '../types'
import { dueReminders, ticketFingerprint, upcomingWindows } from './reminders'

const opens = '2026-12-20T10:00:00.000Z'
const match: Match = {
  id: 1,
  opponent: 'Chelsea',
  competition: 'Premier League',
  venue: 'Emirates Stadium',
  kickoffAt: '2026-12-27T16:30:00.000Z',
  budgetPence: null,
  notes: '',
  saleWindows: [{ id: 7, matchId: 1, kind: 'Ticket Exchange', opensAt: opens, closesAt: null, sourceNote: '' }]
}
const at = (iso: string) => new Date(iso)

describe('reminder timing', () => {
  it('nothing fires 31 minutes before', () => {
    expect(dueReminders([match], at('2026-12-20T09:29:00.000Z'), new Set()).fire).toEqual([])
  })
  it('the 30-minute reminder fires on time', () => {
    const p = dueReminders([match], at('2026-12-20T09:30:00.000Z'), new Set())
    expect(p.fire.map((r) => r.key)).toEqual(['7:30'])
    expect(p.fire[0].title).toBe('Arsenal vs Chelsea: Ticket Exchange opens in 30 minutes')
  })
  it('the 5-minute and opening reminders fire on time', () => {
    expect(dueReminders([match], at('2026-12-20T09:55:00.000Z'), new Set(['7:30'])).fire.map((r) => r.key)).toEqual(['7:5'])
    expect(dueReminders([match], at('2026-12-20T10:00:30.000Z'), new Set(['7:30', '7:5'])).fire.map((r) => r.key)).toEqual(['7:0'])
  })
  it('a reminder never fires twice', () => {
    expect(dueReminders([match], at('2026-12-20T09:31:00.000Z'), new Set(['7:30'])).fire).toEqual([])
  })
  it('after the Mac wakes late, only the most urgent shows and the rest are skipped', () => {
    const p = dueReminders([match], at('2026-12-20T10:02:00.000Z'), new Set())
    expect(p.fire.map((r) => r.key)).toEqual(['7:0'])
    expect(p.skip).toEqual(['7:5'])
  })
  it('more than 10 minutes late is not shown at all', () => {
    expect(dueReminders([match], at('2026-12-20T10:11:00.000Z'), new Set(['7:30', '7:5'])).fire).toEqual([])
  })
})

describe('upcoming windows', () => {
  it('drops windows that are over and sorts the rest', () => {
    const m: Match = {
      ...match,
      saleWindows: [
        { id: 1, matchId: 1, kind: 'Ballot', opensAt: '2026-12-01T10:00:00.000Z', closesAt: '2026-12-02T10:00:00.000Z', sourceNote: '' },
        { id: 3, matchId: 1, kind: 'General sale', opensAt: '2026-12-22T10:00:00.000Z', closesAt: null, sourceNote: '' },
        { id: 2, matchId: 1, kind: 'Ticket Exchange', opensAt: '2026-12-20T10:00:00.000Z', closesAt: null, sourceNote: '' }
      ]
    }
    expect(upcomingWindows([m], at('2026-12-10T00:00:00.000Z')).map((x) => x.window.id)).toEqual([2, 3])
  })
})

describe('ticket fingerprint', () => {
  it('ignores spaces and letter case', () => {
    const a = ticketFingerprint({ matchId: 1, block: '11', row: 'a ', seat: '349', pricePence: 8500 })
    const b = ticketFingerprint({ matchId: 1, block: ' 11', row: 'A', seat: '349', pricePence: 8500 })
    expect(a).toBe(b)
  })
  it('a different price is a different listing', () => {
    expect(ticketFingerprint({ matchId: 1, block: '11', row: 'A', seat: '1', pricePence: 8500 })).not.toBe(
      ticketFingerprint({ matchId: 1, block: '11', row: 'A', seat: '1', pricePence: 9000 })
    )
  })
})
