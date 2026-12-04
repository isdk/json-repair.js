import { describe, expect, it } from 'vitest'
import {
  jsonRepair,
  jsonRepairResult,
  SchemaWalker,
  validateValue,
} from '../src/index.js'

/**
 * `patternProperties` names a class of keys instead of one key, which is how a document of
 * unknown shape (`counts`, `labels`, `var_*`) gets described at all. So it has to do the three
 * things a declared property does: say what the value is (coercion), say whether it fits
 * (validation), and say that the key belongs here (`additionalProperties`).
 */
const counters = {
  type: 'object',
  patternProperties: { '^count_': { type: 'integer' } },
}

describe('patternProperties', () => {
  it('types the value of a key it names, and only that key', async () => {
    expect(
      await jsonRepair('{ count_a: "12", other: "12" }', counters)
    ).toEqual({ count_a: 12, other: '12' })
  })

  it('reports a value that breaks the Schema behind the pattern', async () => {
    const result = await jsonRepairResult('{ count_a: "plenty" }', counters)
    expect(result.value).toEqual({ count_a: 'plenty' })
    expect(result.errors).toEqual([
      { path: ['count_a'], message: 'expected integer, got string' },
    ])
  })

  it('names keys, so an unmatched one is extra where they are forbidden', async () => {
    const result = await jsonRepairResult('{ count_a: 1, total: 2 }', {
      ...counters,
      additionalProperties: false,
    })
    expect(result.value).toEqual({ count_a: 1 })
    expect(result.discarded).toEqual(['total: 2'])
    expect(result.flags).toContain('undeclared-keys-dropped')
  })

  it('is judged by the pattern, not by a key that merely contains it', async () => {
    const result = await jsonRepairResult('{ counted: 1 }', {
      ...counters,
      additionalProperties: false,
    })
    expect(result.value).toEqual({})
    expect(result.discarded).toEqual(['counted: 1'])
  })

  it('outranks the additionalProperties default of the whole document', async () => {
    expect(
      await jsonRepair('{ count_a: 7, other: 7 }', counters, {
        additionalProperties: { type: 'string' },
      })
    ).toEqual({ count_a: 7, other: '7' })
  })

  it('is beaten by a key the level names outright', async () => {
    const schema = {
      type: 'object',
      properties: { count_a: { type: 'string' } },
      patternProperties: { '^count_': { type: 'integer' } },
    }
    expect(await jsonRepair('{ count_a: 7 }', schema)).toEqual({
      count_a: '7',
    })
  })

  it('lets each pattern describe the keys it matches', async () => {
    const schema = {
      type: 'object',
      patternProperties: {
        '^count_': { type: 'integer' },
        count$: { type: 'string' },
      },
    }
    expect(
      await jsonRepair('{ count_a: "12", big_count: 12 }', schema)
    ).toEqual({ count_a: 12, big_count: '12' })
  })

  it('does not judge a key by a pattern the engine cannot read', async () => {
    const result = await jsonRepairResult('{ anything: "x" }', {
      type: 'object',
      patternProperties: { '(?i)count': { type: 'integer' } },
      additionalProperties: false,
    })
    expect(result.value).toEqual({ anything: 'x' })
    expect(result.errors).toEqual([])
  })

  it('applies inside a list', async () => {
    expect(
      await jsonRepair('[{ tag_a: "1", name: "x" }]', {
        type: 'array',
        items: {
          type: 'object',
          patternProperties: { '^tag_': { type: 'number' } },
        },
      })
    ).toEqual([{ tag_a: 1, name: 'x' }])
  })

  it('breaks a greedy value at a key it names', async () => {
    const schema = {
      type: 'object',
      properties: { title: { type: 'string' } },
      patternProperties: { '^count_': { type: 'number' } },
    }
    expect(
      await jsonRepair('{ title: the answer count_a: 3 }', schema)
    ).toEqual({ title: 'the answer', count_a: 3 })
  })

  it('is described by the first pattern that matches it', async () => {
    const schema = {
      type: 'object',
      patternProperties: {
        '^count_': { type: 'integer' },
        _a$: { type: 'string' },
      },
    }
    expect(await jsonRepair('{ count_a: 7 }', schema)).toEqual({ count_a: 7 })
  })

  it('describes a level its key opens', async () => {
    const schema = {
      type: 'object',
      patternProperties: {
        '^item_': {
          type: 'object',
          properties: { n: { type: 'number' } },
          additionalProperties: false,
        },
      },
    }
    expect(await jsonRepair('{ item_a: { n: "5", junk: 1 } }', schema)).toEqual(
      { item_a: { n: 5 } }
    )
  })

  it('works from inside a combinator', async () => {
    const schema = {
      type: 'object',
      allOf: [{ patternProperties: { '^count_': { type: 'integer' } } }],
    }
    expect(await jsonRepair('{ count_a: "12" }', schema)).toEqual({
      count_a: 12,
    })
  })

  it('counts a covered key as declared when it ranks a fragment', async () => {
    const covered = await jsonRepairResult(
      '{ count_a: 1, count_b: 2 }',
      counters
    )
    expect(covered.candidates[0].score.undeclaredKeys).toBe(0)

    const extra = await jsonRepairResult('{ count_a: 1, total: 2 }', counters)
    expect(extra.candidates[0].score.undeclaredKeys).toBe(1)
  })

  it('tells a key it covers from an extra one when validating a value directly', async () => {
    const walker = await SchemaWalker.create({
      ...counters,
      additionalProperties: false,
    })
    expect(validateValue({ count_a: 1, total: 2 }, walker)).toEqual([
      { path: ['total'], message: 'property is not declared by the Schema' },
    ])
  })
})
