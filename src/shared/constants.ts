import type { Category, Preferences, Profile } from './types'

/** The only web addresses the app is ever allowed to open, always in your own browser. */
export const ALLOWED_LINKS = {
  exchange: 'https://www.eticketing.co.uk/arsenal/',
  seatingPlan: 'https://www.arsenal.com/emirates-stadium/emirates-stadium-seating-plan'
} as const

export type AllowedLinkKey = keyof typeof ALLOWED_LINKS

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'shortside_lower', name: 'Shortside Lower', tier: 'Lower', accepted: true, sortOrder: 1 },
  { id: 'shortside_upper', name: 'Shortside Upper', tier: 'Upper', accepted: true, sortOrder: 2 },
  { id: 'longside_lower', name: 'Longside Lower', tier: 'Lower', accepted: true, sortOrder: 3 },
  { id: 'longside_lower_central', name: 'Longside Lower Central', tier: 'Lower', accepted: true, sortOrder: 4 },
  { id: 'longside_upper', name: 'Longside Upper', tier: 'Upper', accepted: true, sortOrder: 5 },
  { id: 'longside_upper_central', name: 'Longside Upper Central', tier: 'Upper', accepted: true, sortOrder: 6 }
]

export const DEFAULT_PREFERENCES: Preferences = {
  maxPricePence: 10000, // £100.00
  requiredTicketCount: 1,
  acceptLower: true,
  acceptUpper: true,
  anyRow: true,
  soundOn: true
}

export const DEFAULT_PROFILE: Profile = { name: '', membershipReference: '' }

/** Below this confidence a ticket is never ELIGIBLE, only NEEDS VERIFICATION. */
export const MIN_CONFIDENCE = 0.8
