import { describe, it, expect } from 'vitest'
import { jsonRepairResult } from '../src/index.js'

/**
 * An element the list leaves empty (issue #4) — the same statement as issue #3, written one
 * level down: `[1, , 3]` says *an element here, no value*.
 *
 * The list used to answer it by not creating the position at all, so the item loop's "did the
 * cursor move?" test read as "is there an item here", the hole vanished and everything after
 * it moved down an index. That moves data, which is worse than the empty value issue #3
 * complains about, and it was reported by nothing: no flag, nothing in `discarded`.
 *
 * The convention is the one the language of the literal already states, and `JSON.parse`
 * agrees with on the JS side: a separator opens a slot unless the list ends right after it, so
 * a run of N separators between two items holds N-1 empty elements, and a trailing separator
 * holds none. `emptyValue` then decides what the slot holds:
 *
 * - `keep` (default) and `null` hold `null`. An element has no "residue text" to keep the way
 *   a member does, and JSON's own word for *nothing here* is the honest shape; `''` would put
 *   a string in a list of numbers and be indistinguishable from one the model wrote.
 * - `drop` leaves the slot out, which is the old compaction — now reported.
 *
 * Positions are decided while parsing and their shape is settled with the rest of the answer,
 * so the index the caller validates is the index the policy means.
 */

const numbers = { type: 'array', items: { type: 'number' } }
const holder = {
  type: 'object',
  properties: { L: { type: 'array', items: { type: 'number' } } },
}
const records = {
  type: 'array',
  items: { type: 'object', properties: { a: { type: 'number' } } },
}

describe('an element the list left empty', () => {
  it('keeps the position, and says the element was created', async () => {
    const result = await jsonRepairResult('[1,,3]', numbers)
    expect(result.value).toStrictEqual([1, null, 3])
    expect(JSON.stringify(result.value)).toBe('[1,null,3]')
    expect(result.flags).toContain('empty-value-created')
    expect(result.discarded).toEqual([])
  })

  it('invents no value: the hole is null, not an empty string', async () => {
    const result = await jsonRepairResult('[1,,3]', numbers)
    expect(result.value[1]).toBe(null)
  })

  it('reads a run of separators the way the literal does: N separators, N-1 elements', async () => {
    expect((await jsonRepairResult('[1,,,3]', numbers)).value).toStrictEqual([
      1,
      null,
      null,
      3,
    ])
  })

  it('holds a hole at the front of the list, like the literal', async () => {
    expect((await jsonRepairResult('[,1]', numbers)).value).toStrictEqual([
      null,
      1,
    ])
    // `[ , ]` is one separator opening one slot, and the list ends after the next one.
    expect((await jsonRepairResult('[ , ]', numbers)).value).toStrictEqual([
      null,
    ])
  })

  it('holds a hole at the end of the list, like the literal', async () => {
    expect((await jsonRepairResult('[1,,]', numbers)).value).toStrictEqual([
      1,
      null,
    ])
    expect((await jsonRepairResult('[1,,3,]', numbers)).value).toStrictEqual([
      1,
      null,
      3,
    ])
  })

  it('does not invent an element for a separator that only closes the list', async () => {
    for (const input of ['[]', '[ ]', '[1,]']) {
      const result = await jsonRepairResult(input, numbers)
      expect(result.flags).not.toContain('empty-value-created')
    }
    expect((await jsonRepairResult('[1,]', numbers)).value).toStrictEqual([1])
    expect((await jsonRepairResult('[]', numbers)).value).toStrictEqual([])
    // `[1, , ]` is two separators with the list ending after the second: one slot, exactly as
    // the literal reads it.
    expect((await jsonRepairResult('[1, , ]', numbers)).value).toStrictEqual([
      1,
      null,
    ])
  })

  it('reports the empty element it leaves out under drop', async () => {
    const result = await jsonRepairResult('[1,,3]', numbers, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual([1, 3])
    expect(result.flags).toContain('empty-value-dropped')
    expect(result.flags).not.toContain('empty-value-created')
  })

  it('writes null under null, which is what an element position holds', async () => {
    const result = await jsonRepairResult('[1,,3]', numbers, {
      emptyValue: 'null',
    })
    expect(result.value).toStrictEqual([1, null, 3])
    expect(result.flags).toContain('empty-value-created')
  })

  it('applies the same rule to a list held by a key', async () => {
    const result = await jsonRepairResult('{ L: [1,,3] }', holder)
    expect(result.value).toStrictEqual({ L: [1, null, 3] })
    expect(result.flags).toContain('empty-value-created')
  })

  it('applies the same rule to a list of records', async () => {
    const result = await jsonRepairResult('[{a: 1},,{a: 2}]', records, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual([{ a: 1 }, { a: 2 }])
    expect(result.flags).toContain('empty-value-dropped')
  })

  it('makes the length the Schema validates the length the policy means', async () => {
    const three = {
      type: 'array',
      items: { type: 'number' },
      minItems: 3,
    }
    const kept = await jsonRepairResult('[1,,3]', three)
    // The document did write three elements; keeping the position is what makes `minItems`
    // mean what the Schema says it means. What is still reported is the hole itself.
    expect(kept.errors.some((e) => e.message.includes('minItems'))).toBe(false)
    expect(kept.value).toStrictEqual([1, null, 3])

    const dropped = await jsonRepairResult('[1,,3]', three, {
      emptyValue: 'drop',
    })
    expect(dropped.value).toStrictEqual([1, 3])
    expect(dropped.errors.some((e) => e.message.includes('minItems'))).toBe(
      true
    )
  })

  it('reports the empty element as the validation violation it is', async () => {
    // A list of numbers holding nothing at index 1 is not a list of three numbers, and the
    // caller is owed that either way: `errors` says which position is short.
    const result = await jsonRepairResult('[1,,3]', numbers)
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].path).toEqual([1])
  })

  it('leaves a list with no holes exactly as it was', async () => {
    for (const emptyValue of ['keep', 'drop', 'null'] as const) {
      const result = await jsonRepairResult('[1, 2, 3]', numbers, {
        emptyValue,
      })
      expect(result.value).toStrictEqual([1, 2, 3])
      expect(result.flags).not.toContain('empty-value-created')
      expect(result.flags).not.toContain('empty-value-dropped')
    }
  })
})
