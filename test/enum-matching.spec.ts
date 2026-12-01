import { describe, expect, it } from 'vitest'

import { SchemaWalker, jsonRepairResult, validateValue } from '../src/index.js'

/**
 * An `enum` says which values are allowed, so a match is a question about the value, not about
 * its string form. Comparing `String(option) === String(value)` lets `true` answer `enum:
 * ['x']`-shaped lists, `null` answer `enum: ['null']`, and `[]` answer `enum: ['']` - each one
 * an error that goes unreported, and `errors` is the first key the candidate ranking reads.
 *
 * The one gap worth bridging is the repair's own: it may hand back text where the Schema lists
 * a number (`"3"` for `enum: [3]`), so two values agree when both spell the same number.
 */
const check = async (property: any, value: any) => {
  const walker = await SchemaWalker.create({
    type: 'object',
    properties: { v: property },
  })
  return validateValue({ v: value }, walker)
}

describe('enum matches the value, not its string form', () => {
  it('reports a boolean where the Schema lists the word', async () => {
    expect(await check({ enum: ['x', 'on'] }, true)).toHaveLength(1)
    expect(await check({ enum: [true, false] }, 'true')).toHaveLength(1)
  })

  it('reports a string that only spells null', async () => {
    expect(await check({ enum: [null] }, 'null')).toHaveLength(1)
  })

  it('reports an array where the Schema lists the empty string', async () => {
    expect(await check({ enum: ['x', ''] }, [])).toHaveLength(1)
    expect(await check({ enum: [[]] }, '')).toHaveLength(1)
  })

  it('reports a string that is the printout of a listed object', async () => {
    expect(
      await check({ enum: [{ a: 1 }, 'z'] }, '[object Object]')
    ).toHaveLength(1)
  })

  it('still accepts the text form of a listed number', async () => {
    expect(await check({ enum: [3, 4] }, '3')).toHaveLength(0)
    expect(await check({ enum: ['3', '4'] }, 3)).toHaveLength(0)
    expect(await check({ enum: [3] }, '3.0')).toHaveLength(0)
  })

  it('does not accept prose about a number', async () => {
    expect(await check({ enum: [3] }, 'three')).toHaveLength(1)
  })
})

describe('coercion does not invent an enum entry', () => {
  it('leaves the printout of a listed entry as the text it is', async () => {
    const result = await jsonRepairResult('{"v": "[object Object]"}', {
      type: 'object',
      properties: { v: { enum: [{ a: 1 }, 'z'] } },
    })
    expect(result.value.v).toBe('[object Object]')
    expect(result.errors.map((e) => e.path.join('.'))).toContain('v')
  })

  it('does not read punctuation as the empty enum entry', async () => {
    const result = await jsonRepairResult('{"v": "()" }', {
      type: 'object',
      properties: { v: { enum: ['x', ''] } },
    })
    expect(result.value.v).toBe('()')
  })

  it('still matches the entry the model spelled its own way', async () => {
    const result = await jsonRepairResult('{ v: Processing! }', {
      type: 'object',
      properties: { v: { type: 'string', enum: ['processing', 'failed'] } },
    })
    expect(result.value.v).toBe('processing')
    expect(result.errors).toEqual([])
  })

  it('still coerces noisy text to a listed number', async () => {
    const result = await jsonRepairResult('{ v: "about 1,200 people" }', {
      type: 'object',
      properties: { v: { type: 'number', enum: [1200, 40] } },
    })
    expect(result.value.v).toBe(1200)
    expect(result.errors).toEqual([])
  })
})

describe('the candidate ranking sees the value', () => {
  it('does not let a false enum hit choose the worse fragment', async () => {
    const result = await jsonRepairResult(
      `first try: { "a": [], "b": "a paragraph of real content here" }
second try: { "a": "x" }`,
      {
        type: 'object',
        properties: { a: { enum: ['x', ''] }, b: { type: 'string' } },
        required: ['a'],
      },
      { coerceTypes: false }
    )
    expect(result.value).toEqual({ a: 'x' })
  })
})

/**
 * `const` and `enum` are the same question - is this value one of these values - so they answer it
 * the same way: by content for objects and arrays, and by the number a numeric string spells.
 * Before this, an `enum` entry that was an object could never be matched (the parsed document
 * never holds the Schema's own object), while `const` matched it fine.
 */
describe('const and enum answer the same question', () => {
  it('matches a listed object or array by content', async () => {
    expect(await check({ enum: [{ a: 1 }, { b: 2 }] }, { a: 1 })).toHaveLength(
      0
    )
    expect(await check({ enum: [[1, 2], [3]] }, [3])).toHaveLength(0)
    expect(await check({ enum: [{ a: 1 }] }, { a: 2 })).toHaveLength(1)
  })

  it('matches a constant object or array by content', async () => {
    expect(await check({ const: { a: 1 } }, { a: 1 })).toHaveLength(0)
    expect(await check({ const: [1, 2] }, [1, 3])).toHaveLength(1)
  })

  it('accepts a listed object read from a document', async () => {
    const result = await jsonRepairResult('{ v: { a: 1 } }', {
      type: 'object',
      properties: { v: { enum: [{ a: 1 }, { b: 2 }] } },
    })
    expect(result.value).toEqual({ v: { a: 1 } })
    expect(result.errors).toEqual([])
  })

  it('agrees about the text form of a number', async () => {
    expect(await check({ const: 3 }, '3')).toHaveLength(0)
    expect(await check({ const: 'fixed' }, '3')).toHaveLength(1)
    expect(await check({ enum: [3] }, '3')).toHaveLength(0)
  })

  it('never reads a printout as the value it was printed from', async () => {
    expect(await check({ const: { a: 1 } }, '[object Object]')).toHaveLength(1)
    expect(await check({ const: true }, 'true')).toHaveLength(1)
    expect(await check({ const: null }, 'null')).toHaveLength(1)
  })
})
