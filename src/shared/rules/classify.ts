import type { BlockEntry, Category, CategoryId, Tier } from '../types'

export type Classification =
  | {
      kind: 'classified'
      block: string
      categoryId: CategoryId
      categoryName: string
      tier: Tier
      stand: string
      verified: boolean
    }
  | { kind: 'unknown'; block: string; reason: string }

/** "Block 11", "blk 11", " 011 " -> "11". Club Level keeps its letter: "b62" -> "B62". */
export function normaliseBlock(input: string): string {
  const s = input.trim().toUpperCase().replace(/^(BLOCK|BLK)\s*/, '').replace(/\s+/g, '')
  const m = /^([A-Z]?)0*(\d+)$/.exec(s)
  return m ? `${m[1]}${m[2]}` : s
}

/**
 * Find which of your six categories a block belongs to.
 * Never guesses: anything not clearly in your map comes back as "unknown" with a reason.
 */
export function classifyBlock(input: string, blocks: BlockEntry[], categories: Category[]): Classification {
  const block = normaliseBlock(input)
  if (block === '') return { kind: 'unknown', block, reason: 'No block number given.' }
  if (/^B\d+$/.test(block)) {
    return { kind: 'unknown', block, reason: `Block ${block} is Club Level, which is not one of your six categories.` }
  }
  if (!/^\d+$/.test(block)) {
    return { kind: 'unknown', block, reason: `"${input.trim()}" is not a block number the app recognises.` }
  }
  const entry = blocks.find((b) => b.block === block)
  if (!entry) return { kind: 'unknown', block, reason: `Block ${block} is not in your block map.` }
  if (!entry.categoryId) {
    return {
      kind: 'unknown',
      block,
      reason: `Block ${block} (${entry.stand}) has no category yet. Assign one on the Block Map screen.`
    }
  }
  const category = categories.find((c) => c.id === entry.categoryId)
  if (!category) return { kind: 'unknown', block, reason: `Block ${block} points to a category that no longer exists.` }
  return {
    kind: 'classified',
    block,
    categoryId: category.id,
    categoryName: category.name,
    tier: entry.tier,
    stand: entry.stand,
    verified: entry.verified
  }
}
