import type { Match, SaleWindow } from '../types'

export interface DueReminder {
  /** Unique per window and lead time, so the same reminder can never fire twice. */
  key: string
  saleWindowId: number
  title: string
  body: string
}

/** Minutes before a sale window opens that you get a reminder. 0 = "opening now". */
export const REMINDER_LEADS = [30, 5, 0] as const

/** How late a reminder may still fire (e.g. if the Mac was asleep). After that it is skipped. */
export const LATE_GRACE_MINUTES = 10

const MIN = 60_000

export interface ReminderPlan {
  /** Reminders to show now. */
  fire: DueReminder[]
  /** Reminders that are due but replaced by a more urgent one for the same window. Mark them done silently. */
  skip: string[]
}

/**
 * Which reminders should fire right now.
 * A reminder fires once its time has come, as long as it is not more than LATE_GRACE_MINUTES late
 * and has not fired before (firedKeys). If several are due for one window at once (the Mac was asleep),
 * only the most urgent is shown.
 */
export function dueReminders(matches: Match[], now: Date, firedKeys: Set<string>): ReminderPlan {
  const due: DueReminder[] = []
  for (const m of matches) {
    for (const w of m.saleWindows) {
      const opens = Date.parse(w.opensAt)
      if (Number.isNaN(opens)) continue
      for (const lead of REMINDER_LEADS) {
        const key = `${w.id}:${lead}`
        if (firedKeys.has(key)) continue
        const late = now.getTime() - (opens - lead * MIN)
        if (late < 0 || late > LATE_GRACE_MINUTES * MIN) continue
        due.push({ key, saleWindowId: w.id, ...reminderText(m, w, lead) })
      }
    }
  }
  const best = new Map<number, DueReminder>()
  for (const r of due) {
    const prev = best.get(r.saleWindowId)
    if (!prev || leadOf(r) < leadOf(prev)) best.set(r.saleWindowId, r)
  }
  const fire = [...best.values()]
  return { fire, skip: due.filter((r) => !fire.includes(r)).map((r) => r.key) }
}

const leadOf = (r: DueReminder) => Number(r.key.split(':')[1])

function reminderText(m: Match, w: SaleWindow, lead: number): { title: string; body: string } {
  const when = lead === 0 ? 'opens now' : `opens in ${lead} minutes`
  return {
    title: `Arsenal vs ${m.opponent}: ${w.kind} ${when}`,
    body: `${m.competition}, kick-off ${formatLocal(m.kickoffAt)}. Open the Ticket Exchange from the app.`
  }
}

export function formatLocal(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/** Same match + block + row + seat + price = the same ticket. Used to avoid duplicate entries and alerts. */
export function ticketFingerprint(t: { matchId: number | null; block: string; row: string; seat: string; pricePence: number | null }): string {
  const norm = (s: string) => s.trim().toUpperCase()
  return [t.matchId ?? '-', norm(t.block), norm(t.row), norm(t.seat), t.pricePence ?? '-'].join('|')
}

/** Sale windows that are still ahead or open now, soonest first. */
export function upcomingWindows(matches: Match[], now: Date): { match: Match; window: SaleWindow }[] {
  return matches
    .flatMap((match) => match.saleWindows.map((window) => ({ match, window })))
    .filter(({ window }) => {
      const end = window.closesAt ? Date.parse(window.closesAt) : Date.parse(window.opensAt) + 60 * MIN
      return end >= now.getTime()
    })
    .sort((a, b) => Date.parse(a.window.opensAt) - Date.parse(b.window.opensAt))
}
