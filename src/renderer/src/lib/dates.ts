/** "2026-12-20T09:00" typed in a date box (your local time) -> ISO time stored in the database. */
export const localInputToIso = (v: string): string | null => {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** ISO time -> value for a date box, in your local time. */
export const isoToLocalInput = (iso: string): string => {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "in 3 days", "in 25 min", "open now", "2 h ago". */
export function relative(iso: string, now = new Date()): string {
  const diff = Date.parse(iso) - now.getTime()
  const abs = Math.abs(diff)
  const min = Math.round(abs / 60_000)
  const text = min < 60 ? `${min} min` : min < 36 * 60 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} days`
  return diff >= 0 ? `in ${text}` : `${text} ago`
}
