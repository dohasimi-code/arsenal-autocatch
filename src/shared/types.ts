// Shared types used by the screens, the rules and the database layer.

export type Tier = 'Lower' | 'Upper'

export type CategoryId =
  | 'shortside_lower'
  | 'shortside_upper'
  | 'longside_lower'
  | 'longside_lower_central'
  | 'longside_upper'
  | 'longside_upper_central'

export interface Category {
  id: CategoryId
  name: string
  tier: Tier
  accepted: boolean
  sortOrder: number
}

export interface BlockEntry {
  /** Block label exactly as Arsenal prints it, e.g. "11" or "123". */
  block: string
  stand: string
  tier: Tier
  /** null = not assigned to any of the six categories yet (e.g. a corner). */
  categoryId: CategoryId | null
  /** true once you have checked this block against the official plan. */
  verified: boolean
  note: string
}

export interface Preferences {
  maxPricePence: number
  requiredTicketCount: number
  acceptLower: boolean
  acceptUpper: boolean
  anyRow: boolean
  soundOn: boolean
}

export interface Profile {
  name: string
  membershipReference: string
}

export interface AppState {
  profile: Profile
  preferences: Preferences
  categories: Category[]
  blocks: BlockEntry[]
  databasePath: string
}

export type SaleWindowKind = 'Ballot' | 'Ticket Exchange' | 'General sale' | 'Other'

export interface SaleWindow {
  id: number
  matchId: number
  kind: SaleWindowKind
  /** ISO time, e.g. 2026-12-20T09:00:00.000Z */
  opensAt: string
  closesAt: string | null
  sourceNote: string
}

export interface Match {
  id: number
  opponent: string
  competition: string
  venue: string
  kickoffAt: string
  budgetPence: number | null
  notes: string
  saleWindows: SaleWindow[]
}

export type MatchInput = Omit<Match, 'id' | 'saleWindows'>
export type SaleWindowInput = Omit<SaleWindow, 'id'>

export interface TicketCheck {
  id: number
  matchId: number | null
  block: string
  row: string
  seat: string
  pricePence: number | null
  quantity: number | null
  categoryName: string | null
  status: 'ELIGIBLE' | 'REJECTED' | 'NEEDS_VERIFICATION'
  reason: string
  createdAt: string
  duplicate?: boolean
}

export interface TicketInput {
  matchId: number | null
  block: string
  row: string
  seat: string
  price: string
  quantity: number
}

export interface AppNotification {
  id: number
  kind: 'reminder' | 'ticket'
  title: string
  body: string
  read: boolean
  createdAt: string
}
