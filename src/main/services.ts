// The two jobs the background part runs: checking a ticket you entered, and the reminder clock.
// Kept free of Electron so they can be tested on their own. "notify" shows the desktop notification.
import { classifyBlock } from '../shared/rules/classify'
import { evaluateEligibility } from '../shared/rules/eligibility'
import { formatPence, parsePricePence } from '../shared/rules/money'
import { dueReminders, ticketFingerprint } from '../shared/rules/reminders'
import type { TicketCheck, TicketInput } from '../shared/types'
import type { AppDatabase } from './db/database'

export type Notify = (title: string, body: string) => void

export async function submitTicket(db: AppDatabase, input: TicketInput, notify: Notify): Promise<TicketCheck> {
  const state = await db.getState()
  const matches = await db.listMatches()
  const match = matches.find((m) => m.id === input.matchId) ?? null
  const classification = classifyBlock(input.block, state.blocks, state.categories)
  const pricePence = parsePricePence(input.price)
  const result = evaluateEligibility(
    { classification, pricePence, quantity: input.quantity, confidence: 1, row: input.row, seat: input.seat },
    state.preferences,
    state.categories,
    match?.budgetPence
  )
  const block = classification.block
  const ticket = await db.recordTicket({
    matchId: match?.id ?? null,
    block,
    row: input.row.trim(),
    seat: input.seat.trim(),
    pricePence,
    quantity: input.quantity,
    categoryId: classification.kind === 'classified' ? classification.categoryId : null,
    status: result.status,
    reason: [result.reason, ...result.warnings].join(' '),
    confidence: 1,
    fingerprint: ticketFingerprint({ matchId: match?.id ?? null, block, row: input.row, seat: input.seat, pricePence }),
    source: 'typed'
  })

  if (ticket.status === 'ELIGIBLE' && !ticket.duplicate) {
    const title = 'ARSENAL TICKET MATCH'
    const body = [
      match ? `Arsenal vs ${match.opponent}` : null,
      `${ticket.categoryName} · Block ${ticket.block}`,
      [ticket.row && `Row ${ticket.row}`, ticket.seat && `Seat ${ticket.seat}`].filter(Boolean).join(' · ') || null,
      pricePence !== null ? formatPence(pricePence) : null
    ]
      .filter(Boolean)
      .join('\n')
    await db.addNotification({ kind: 'ticket', title, body, ticketCheckId: ticket.id })
    notify(title, body)
  }
  return ticket
}

/** One tick of the reminder clock. Safe to call as often as you like: each reminder fires only once, even across restarts. */
export async function reminderTick(db: AppDatabase, now: Date, notify: Notify): Promise<number> {
  const plan = dueReminders(await db.listMatches(), now, await db.firedReminderKeys())
  await db.markRemindersFired([...plan.fire.map((r) => r.key), ...plan.skip])
  for (const r of plan.fire) {
    await db.addNotification({ kind: 'reminder', title: r.title, body: r.body, saleWindowId: r.saleWindowId })
    notify(r.title, r.body)
  }
  return plan.fire.length
}
