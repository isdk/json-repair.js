import { describe, expect, it } from 'vitest'

import { jsonRepairResult } from '../src/index.js'

/**
 * The parser, the validator and the candidate scorer all walk the document recursively, so a
 * document nested deeper than the host stack is not a repair outcome - it is a `RangeError`
 * that escapes the documented contract. The parser stops at a limit instead, and says so: the
 * containers are closed as far as it got, the text it never read is listed in `discarded`,
 * and `nesting-limited` names the reason the answer is shallow.
 */
const nest = (depth: number) => '{"a":'.repeat(depth) + '1' + '}'.repeat(depth)

const depthOf = (value: any): number => {
  let depth = 0
  while (value && typeof value === 'object') {
    depth++
    value = Array.isArray(value) ? value[0] : value.a
  }
  return depth
}

describe('the nesting limit', () => {
  it('reads a document at the limit whole, and flags nothing', async () => {
    const result = await jsonRepairResult(nest(1000), undefined)
    expect(depthOf(result.value)).toBe(1000)
    expect(result.flags).not.toContain('nesting-limited')
    expect(result.discarded).toEqual([])
  })

  it('answers a document nested deeper than the stack instead of throwing', async () => {
    const result = await jsonRepairResult(nest(20000), undefined)
    expect(depthOf(result.value)).toBeLessThanOrEqual(1000)
    expect(result.flags).toContain('nesting-limited')
  })

  it('lists the text it never read', async () => {
    const result = await jsonRepairResult(nest(20000), undefined)
    expect(result.discarded.join('')).toContain('{')
  })

  it('applies to lists as well as records', async () => {
    const result = await jsonRepairResult(
      '['.repeat(20000) + '1' + ']'.repeat(20000),
      undefined
    )
    expect(depthOf(result.value)).toBeLessThanOrEqual(1000)
    expect(result.flags).toContain('nesting-limited')
  })

  it('applies to a record the Schema declares inside a list, read without braces', async () => {
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          a: { type: 'object', properties: { a: { type: 'object' } } },
        },
      },
    }
    const result = await jsonRepairResult(nest(5000), schema)
    expect(result.flags).toContain('nesting-limited')
  })

  it('still reports what the Schema rejects about the part it read', async () => {
    const schema = {
      type: 'object',
      properties: { a: { type: 'string' } },
      required: ['a'],
    }
    const result = await jsonRepairResult(nest(20000), schema)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('is not raised by an ordinary document', async () => {
    const result = await jsonRepairResult(nest(20), undefined)
    expect(depthOf(result.value)).toBe(20)
    expect(result.flags).toEqual([])
  })
})
