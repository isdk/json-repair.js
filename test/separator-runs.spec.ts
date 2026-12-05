import { describe, it, expect } from 'vitest'
import { jsonRepairResult } from '../src/index.js'

/**
 * A run of separators is one separator (issue #5).
 *
 * Whether a comma ends a captured value was decided by looking at the single character after
 * it: `}` / `]`, the end of the text, an unfinished key, or a key the Schema declares. A run
 * breaks that test — the character after the first comma is another comma, which is not a key —
 * so the first comma of `{ V: ,, }` became the value, and `{ a: x,, }` ended with a comma glued
 * to it. The question is never "what is after this comma" but "what is after the separator".
 *
 * Fixing the boundary is half the job: once the run is structural, the member carries nothing,
 * and issue #3's `emptyValue` decides its shape.
 */

const typed = {
  type: 'object',
  properties: {
    V: { type: 'string' },
    a: { type: 'string' },
    b: { type: 'number' },
  },
}

const loose = {
  type: 'object',
  properties: { V: { type: 'string' } },
}

describe('a run of separators', () => {
  it('leaves the member empty instead of writing punctuation into it', async () => {
    const result = await jsonRepairResult('{ V: ,, }', typed)
    expect(result.value).toStrictEqual({ V: '' })
    expect(result.flags).toContain('empty-value-created')
    expect(result.discarded).toEqual([])
  })

  it('does not glue a trailing run to the value in front of it', async () => {
    const result = await jsonRepairResult('{ a: x,, }', typed)
    expect(result.value).toStrictEqual({ a: 'x' })
  })

  it('ends the member at the run when a declared key follows it', async () => {
    const result = await jsonRepairResult('{ V: ,, b: 2 }', typed)
    expect(result.value).toStrictEqual({ V: '', b: 2 })
    expect(result.flags).toContain('empty-value-created')
  })

  it('reads a run exactly as it reads one separator', async () => {
    // The invariant the old probe missed: the length of the run is not information.
    const one = await jsonRepairResult('{ V: , b: 2 }', typed)
    const two = await jsonRepairResult('{ V: ,, b: 2 }', typed)
    const spaced = await jsonRepairResult('{ V: , , b: 2 }', typed)
    expect(two.value).toStrictEqual(one.value)
    expect(spaced.value).toStrictEqual(one.value)
    expect(two.flags).toStrictEqual(one.flags)
    expect(spaced.flags).toStrictEqual(one.flags)
  })

  it('leaves a run that is not a boundary in the value, as a single comma would be', async () => {
    // `b` never got a colon, so the document stopped there with either spelling - and the run
    // is not content either. Same answer for one comma and for two.
    const one = await jsonRepairResult('{ V: a, b }', loose)
    const two = await jsonRepairResult('{ V: a,, b }', loose)
    expect(two.value).toStrictEqual(one.value)
    expect(two.discarded).toStrictEqual(one.discarded)
  })

  it('does not discard the separators it made structural', async () => {
    for (const input of ['{ V: ,, }', '{ a: x,, }', '{ V: ,, b: 2 }']) {
      const result = await jsonRepairResult(input, typed, {
        onDiscard: 'throw',
      })
      expect(result.discarded).toEqual([])
    }
  })

  it('settles the empty member it exposes under every mode', async () => {
    const dropped = await jsonRepairResult('{ V: ,, }', typed, {
      emptyValue: 'drop',
    })
    expect(dropped.value).toStrictEqual({})
    expect(dropped.flags).toContain('empty-value-dropped')

    const nulled = await jsonRepairResult('{ V: ,, }', typed, {
      emptyValue: 'null',
    })
    expect(nulled.value).toStrictEqual({ V: null })
    expect(nulled.flags).toContain('empty-value-created')
  })
})
