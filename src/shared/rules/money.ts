/**
 * Turn what you typed or what was read from a screenshot into whole pence.
 * "£85", "85", "85.00", "£ 1,085.5" all work. Returns null if it is not a clear price.
 * Pence avoid rounding mistakes: £100.00 is always exactly 10000.
 */
export function parsePricePence(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) return null
    return Math.round(input * 100)
  }
  const cleaned = input.replace(/£|GBP|\s|,/gi, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const [pounds, pence = ''] = cleaned.split('.')
  return Number(pounds) * 100 + Number(pence.padEnd(2, '0'))
}

export function formatPence(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`
}
