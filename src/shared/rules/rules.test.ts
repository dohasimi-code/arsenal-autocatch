import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES, DEFAULT_PREFERENCES } from '../constants'
import { DRAFT_BLOCK_MAP } from '../blockMapSeed'
import type { BlockEntry, Category, CategoryId } from '../types'
import { classifyBlock, normaliseBlock, type Classification } from './classify'
import { evaluateEligibility, type TicketFacts } from './eligibility'
import { formatPence, parsePricePence } from './money'

const cats = DEFAULT_CATEGORIES
const prefs = DEFAULT_PREFERENCES

const classified = (categoryId: CategoryId, block = '1', verified = true): Classification => {
  const c = cats.find((x) => x.id === categoryId)!
  return { kind: 'classified', block, categoryId, categoryName: c.name, tier: c.tier, stand: 'Test', verified }
}
const ticket = (over: Partial<TicketFacts>): TicketFacts => ({
  classification: classified('shortside_lower'),
  pricePence: 8500,
  quantity: 1,
  confidence: 1,
  ...over
})

describe('your three examples from the spec', () => {
  it('Ticket A: Shortside Lower, block 11, row 20, £85 is ELIGIBLE', () => {
    const r = evaluateEligibility(ticket({ classification: classified('shortside_lower', '11'), row: '20', pricePence: 8500 }), prefs, cats)
    expect(r.status).toBe('ELIGIBLE')
  })
  it('Ticket B: Longside Upper, block 123, row 15, £110 is REJECTED above budget', () => {
    const r = evaluateEligibility(ticket({ classification: classified('longside_upper', '123'), row: '15', pricePence: 11000 }), prefs, cats)
    expect(r.status).toBe('REJECTED')
    expect(r.reason).toBe('Above maximum budget (£110.00 > £100.00).')
  })
  it('Ticket C: unknown section, £75 NEEDS VERIFICATION', () => {
    const r = evaluateEligibility(
      ticket({ classification: { kind: 'unknown', block: '', reason: 'No block number given.' }, pricePence: 7500 }),
      prefs,
      cats
    )
    expect(r.status).toBe('NEEDS_VERIFICATION')
  })
})

describe('all six categories', () => {
  for (const c of cats) {
    it(`${c.name} at £85 is ELIGIBLE`, () => {
      expect(evaluateEligibility(ticket({ classification: classified(c.id) }), prefs, cats).status).toBe('ELIGIBLE')
    })
  }
  it('a category you switched off is REJECTED', () => {
    const off: Category[] = cats.map((c) => (c.id === 'longside_upper' ? { ...c, accepted: false } : c))
    const r = evaluateEligibility(ticket({ classification: classified('longside_upper') }), prefs, off)
    expect(r.status).toBe('REJECTED')
    expect(r.reason).toContain('not an accepted category')
  })
  it('a tier you switched off is REJECTED', () => {
    const r = evaluateEligibility(ticket({ classification: classified('shortside_upper') }), { ...prefs, acceptUpper: false }, cats)
    expect(r.status).toBe('REJECTED')
    expect(r.reason).toBe('Upper tier is not accepted.')
  })
})

describe('price edges', () => {
  it('£99.99 is ELIGIBLE', () => expect(evaluateEligibility(ticket({ pricePence: 9999 }), prefs, cats).status).toBe('ELIGIBLE'))
  it('exactly £100.00 is ELIGIBLE', () => expect(evaluateEligibility(ticket({ pricePence: 10000 }), prefs, cats).status).toBe('ELIGIBLE'))
  it('£100.01 is REJECTED', () => expect(evaluateEligibility(ticket({ pricePence: 10001 }), prefs, cats).status).toBe('REJECTED'))
  it('a match budget overrides the default', () => {
    expect(evaluateEligibility(ticket({ pricePence: 12000 }), prefs, cats, 15000).status).toBe('ELIGIBLE')
  })
  it('missing price NEEDS VERIFICATION', () => {
    expect(evaluateEligibility(ticket({ pricePence: null }), prefs, cats)).toMatchObject({ status: 'NEEDS_VERIFICATION', reason: 'Missing price.' })
  })
})

describe('seats, rows and confidence', () => {
  it('two seats is REJECTED', () => expect(evaluateEligibility(ticket({ quantity: 2 }), prefs, cats).status).toBe('REJECTED'))
  it('row never matters', () => {
    for (const row of ['1', '5', '20', '35', 'ZZ']) {
      expect(evaluateEligibility(ticket({ row }), prefs, cats).status).toBe('ELIGIBLE')
    }
  })
  it('low confidence is never ELIGIBLE', () => {
    expect(evaluateEligibility(ticket({ confidence: 0.79 }), prefs, cats).status).toBe('NEEDS_VERIFICATION')
    expect(evaluateEligibility(ticket({ confidence: 0.8 }), prefs, cats).status).toBe('ELIGIBLE')
  })
  it('an unverified block is ELIGIBLE but carries a warning', () => {
    const r = evaluateEligibility(ticket({ classification: classified('shortside_lower', '9', false) }), prefs, cats)
    expect(r.status).toBe('ELIGIBLE')
    expect(r.warnings[0]).toContain('not verified')
  })
})

describe('block lookup', () => {
  const map: BlockEntry[] = DRAFT_BLOCK_MAP
  it('reads "Block 9", "blk 09" and " 9 " the same', () => {
    expect(normaliseBlock('Block 9')).toBe('9')
    expect(normaliseBlock('blk 09')).toBe('9')
    expect(normaliseBlock(' 9 ')).toBe('9')
  })
  it('finds a North Bank lower block', () => {
    expect(classifyBlock('9', map, cats)).toMatchObject({ kind: 'classified', categoryId: 'shortside_lower', tier: 'Lower' })
  })
  it('finds a central East Stand upper block', () => {
    expect(classifyBlock('112', map, cats)).toMatchObject({ kind: 'classified', categoryId: 'longside_upper_central', tier: 'Upper' })
  })
  it('Club Level is UNKNOWN, never guessed', () => {
    const r = classifyBlock('B62', map, cats)
    expect(r.kind).toBe('unknown')
  })
  it('a block not in the map is UNKNOWN with a reason', () => {
    expect(classifyBlock('240', map, cats)).toEqual({ kind: 'unknown', block: '240', reason: 'Block 240 is not in your block map.' })
  })
  it('a corner with no category is UNKNOWN with a reason', () => {
    const r = classifyBlock('28', map, cats)
    expect(r.kind).toBe('unknown')
    if (r.kind === 'unknown') expect(r.reason).toContain('has no category yet')
  })
  it('rubbish input is UNKNOWN', () => expect(classifyBlock('hello', map, cats).kind).toBe('unknown'))
})

describe('draft block map', () => {
  it('has no duplicate blocks', () => {
    const ids = DRAFT_BLOCK_MAP.map((b) => b.block)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('covers lower blocks 1-32 and upper blocks 91-134 exactly once', () => {
    const ids = new Set(DRAFT_BLOCK_MAP.map((b) => Number(b.block)))
    for (let b = 1; b <= 32; b++) expect(ids.has(b)).toBe(true)
    for (let b = 91; b <= 134; b++) expect(ids.has(b)).toBe(true)
    expect(ids.size).toBe(32 + 44)
  })
  it('every block tier matches its category tier', () => {
    for (const b of DRAFT_BLOCK_MAP) {
      if (!b.categoryId) continue
      expect(cats.find((c) => c.id === b.categoryId)!.tier).toBe(b.tier)
    }
  })
  it('each of the six categories has at least one block', () => {
    for (const c of cats) expect(DRAFT_BLOCK_MAP.some((b) => b.categoryId === c.id)).toBe(true)
  })
  it('starts fully unverified', () => expect(DRAFT_BLOCK_MAP.every((b) => !b.verified)).toBe(true))
})

describe('money', () => {
  it('parses common price formats into pence', () => {
    expect(parsePricePence('£85')).toBe(8500)
    expect(parsePricePence('85.5')).toBe(8550)
    expect(parsePricePence('£ 1,085.00')).toBe(108500)
    expect(parsePricePence(100)).toBe(10000)
  })
  it('refuses unclear prices', () => {
    for (const bad of ['', 'abc', '£-5', '85.555', null]) expect(parsePricePence(bad)).toBeNull()
  })
  it('formats pence', () => expect(formatPence(10000)).toBe('£100.00'))
})
