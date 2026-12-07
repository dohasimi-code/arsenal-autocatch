import { MIN_CONFIDENCE } from '../constants'
import type { Category, Preferences } from '../types'
import type { Classification } from './classify'
import { formatPence } from './money'

export type EligibilityStatus = 'ELIGIBLE' | 'REJECTED' | 'NEEDS_VERIFICATION'

export interface TicketFacts {
  classification: Classification
  /** Total you would pay for one ticket, in pence. null = unknown. */
  pricePence: number | null
  /** Number of seats in this listing. null = unknown. */
  quantity: number | null
  /** 1 for anything you typed; lower for screenshot readings. */
  confidence: number
  /** Row and seat are kept for your records only. They never change the result. */
  row?: string
  seat?: string
}

export interface EligibilityResult {
  status: EligibilityStatus
  reason: string
  warnings: string[]
}

/**
 * Apply your rules in a fixed order. The first rule that fails gives the reason.
 * 1 missing data / low confidence, 2 unknown block, 3 category off, 4 tier off,
 * 5 price over budget (exactly the budget passes), 6 not a single seat, 7 eligible.
 * The row is deliberately never checked.
 */
export function evaluateEligibility(
  ticket: TicketFacts,
  preferences: Preferences,
  categories: Category[],
  budgetOverridePence?: number | null
): EligibilityResult {
  const warnings: string[] = []
  const missing: string[] = []
  if (ticket.pricePence === null) missing.push('price')
  if (ticket.quantity === null) missing.push('number of seats')
  if (missing.length > 0) {
    return { status: 'NEEDS_VERIFICATION', reason: `Missing ${missing.join(' and ')}.`, warnings }
  }
  if (ticket.confidence < MIN_CONFIDENCE) {
    return {
      status: 'NEEDS_VERIFICATION',
      reason: `Reading confidence ${Math.round(ticket.confidence * 100)}% is below ${Math.round(MIN_CONFIDENCE * 100)}%. Check the details.`,
      warnings
    }
  }

  const c = ticket.classification
  if (c.kind === 'unknown') return { status: 'NEEDS_VERIFICATION', reason: c.reason, warnings }
  if (!c.verified) warnings.push(`Block ${c.block} is not verified in your block map yet.`)

  const category = categories.find((cat) => cat.id === c.categoryId)
  if (!category || !category.accepted) {
    return { status: 'REJECTED', reason: `${c.categoryName} is not an accepted category.`, warnings }
  }
  const tierAccepted = c.tier === 'Lower' ? preferences.acceptLower : preferences.acceptUpper
  if (!tierAccepted) return { status: 'REJECTED', reason: `${c.tier} tier is not accepted.`, warnings }

  const budget = budgetOverridePence ?? preferences.maxPricePence
  const price = ticket.pricePence as number
  if (price > budget) {
    return {
      status: 'REJECTED',
      reason: `Above maximum budget (${formatPence(price)} > ${formatPence(budget)}).`,
      warnings
    }
  }

  if (ticket.quantity !== preferences.requiredTicketCount) {
    return {
      status: 'REJECTED',
      reason: `Listing has ${ticket.quantity} seats; you need exactly ${preferences.requiredTicketCount}.`,
      warnings
    }
  }

  return { status: 'ELIGIBLE', reason: 'Matches your preferences.', warnings }
}
