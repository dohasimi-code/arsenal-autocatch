import type { BlockEntry, CategoryId, Tier } from './types'

/*
 * DRAFT block map for the Emirates Stadium.
 *
 * Source: Arsenal's official seating guide image (the club website's Emirates Stadium seating plan page),
 * read on 7 Dec 2026. That image shows block numbers, stands and tiers but NOT the six
 * category names, so the category of every block below is Claude's best reading and
 * EVERY block starts as unverified. Check each one in the app's Block Map screen.
 *
 * Draft rules used:
 * - Lower tier = blocks 1 to 32. Upper tier = blocks 91 to 134. Club Level (B41 to B84) is not included.
 * - "Central" = the blocks between the two penalty-area lines on the East and West stands.
 * - Corner blocks are left without a category, so they show as NEEDS VERIFICATION until you assign them.
 */

const entry = (block: number, stand: string, tier: Tier, categoryId: CategoryId | null, note = ''): BlockEntry => ({
  block: String(block),
  stand,
  tier,
  categoryId,
  verified: false,
  note
})

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)

export const DRAFT_BLOCK_MAP: BlockEntry[] = [
  // ----- Lower tier -----
  ...range(7, 10).map((b) => entry(b, 'North Bank', 'Lower', 'shortside_lower')),
  ...range(23, 27).map((b) => entry(b, 'Clock End', 'Lower', 'shortside_lower')),
  ...[13, 14, 19, 20].map((b) => entry(b, 'East Stand', 'Lower', 'longside_lower')),
  ...[3, 4, 29, 30].map((b) => entry(b, 'West Stand', 'Lower', 'longside_lower')),
  ...range(15, 18).map((b) => entry(b, 'East Stand', 'Lower', 'longside_lower_central')),
  ...[1, 2, 31, 32].map((b) => entry(b, 'West Stand', 'Lower', 'longside_lower_central')),
  ...[5, 6].map((b) => entry(b, 'Corner: North Bank / West', 'Lower', null, 'Corner: assign a category')),
  ...[11, 12].map((b) => entry(b, 'Corner: North Bank / East', 'Lower', null, 'Corner: assign a category')),
  ...[21, 22].map((b) => entry(b, 'Corner: East / Clock End', 'Lower', null, 'Corner: assign a category')),
  entry(28, 'Corner: Clock End / West', 'Lower', null, 'Corner: assign a category'),

  // ----- Upper tier -----
  ...range(100, 104).map((b) => entry(b, 'North Bank', 'Upper', 'shortside_upper')),
  ...range(121, 125).map((b) => entry(b, 'Clock End', 'Upper', 'shortside_upper')),
  ...[110, 115].map((b) => entry(b, 'East Stand', 'Upper', 'longside_upper')),
  ...[93, 132].map((b) => entry(b, 'West Stand', 'Upper', 'longside_upper')),
  ...range(111, 114).map((b) => entry(b, 'East Stand', 'Upper', 'longside_upper_central')),
  ...[91, 92, 133, 134].map((b) => entry(b, 'West Stand', 'Upper', 'longside_upper_central')),
  ...range(94, 99).map((b) => entry(b, 'Corner: West / North Bank', 'Upper', null, 'Corner: assign a category')),
  ...range(105, 109).map((b) => entry(b, 'Corner: North Bank / East', 'Upper', null, 'Corner: assign a category')),
  ...range(116, 120).map((b) => entry(b, 'Corner: East / Clock End', 'Upper', null, 'Corner: assign a category')),
  ...range(126, 131).map((b) => entry(b, 'Corner: Clock End / West', 'Upper', null, 'Corner: assign a category'))
]
