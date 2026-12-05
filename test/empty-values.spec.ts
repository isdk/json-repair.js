import { describe, it, expect } from 'vitest'
import { jsonRepair, jsonRepairResult } from '../src/index.js'

/**
 * What happens to a member the model named but gave no value to (issue #3).
 *
 * Today that question has no convention: the value is the residue of greedy capture, which
 * returns the empty text it read at a closing brace (`src/parser.ts:749`), and the member is
 * written with it because the key and the colon already advanced the cursor
 * (`src/parser.ts:560`). So the switch states the convention, and the flag names the decision
 * either way:
 *
 * - `keep` (default) leaves the member exactly as the parse produced it — today's behaviour —
 *   and reports `empty-value-created` where a value really was produced.
 * - `drop` leaves the member out and reports `empty-value-dropped`.
 * - `null` writes JSON's null and reports `empty-value-created`.
 *
 * Three things it is not:
 *
 * - It is not about an `""` the model wrote. That is content, and the document's own answer
 *   stands untouched.
 * - It is not `fillMissing`: a key the model never mentioned stays unmentioned.
 * - It does not decide existence. `dangling` decides whether a member whose own text was cut
 *   off exists at all; `emptyValue` decides the shape of a member that exists and carries
 *   nothing.
 *
 * And the policy is applied after the fragment has been chosen, not during parsing: the score
 * that ranks rival fragments describes the fragments as parsed.
 */

const flat = {
  type: 'object',
  properties: {
    Country: { type: 'string' },
    V: { type: 'string' },
  },
}

const strictNull = {
  type: 'object',
  properties: {
    Country: { type: 'string' },
    V: { type: ['string', 'null'] },
  },
}

const required = {
  type: 'object',
  properties: {
    Country: { type: 'string' },
    V: { type: 'string' },
  },
  required: ['Country', 'V'],
}

describe('a member the model named but gave no value to', () => {
  it('keeps it as an empty value, and says the value was created', async () => {
    const result = await jsonRepairResult('{ Country: France, V: }', strictNull)
    expect(result.value).toStrictEqual({ Country: 'France', V: '' })
    expect(result.flags).toContain('empty-value-created')
  })

  it('leaves the member out under drop', async () => {
    const result = await jsonRepairResult(
      '{ Country: France, V: }',
      strictNull,
      {
        emptyValue: 'drop',
      }
    )
    expect(result.value).toStrictEqual({ Country: 'France' })
    expect(Object.keys(result.value)).toEqual(['Country'])
    expect(result.flags).toContain('empty-value-dropped')
    expect(result.flags).not.toContain('empty-value-created')
  })

  it('writes null under null', async () => {
    const result = await jsonRepairResult(
      '{ Country: France, V: }',
      strictNull,
      {
        emptyValue: 'null',
      }
    )
    expect(result.value).toStrictEqual({ Country: 'France', V: null })
    expect(result.flags).toContain('empty-value-created')
    expect(result.errors).toEqual([])
  })

  it('obeys null where the Schema does not allow it, and reports the violation', async () => {
    // The Schema is the caller's contract, not a veto on the caller's switch: the library does
    // what was asked and lets `errors` say what it cost. Deciding whether that trade is
    // allowed is the consumer's job.
    const result = await jsonRepairResult('{ Country: France, V: }', flat, {
      emptyValue: 'null',
    })
    expect(result.value).toStrictEqual({ Country: 'France', V: null })
    expect(result.errors.some((e) => e.message.includes('string'))).toBe(true)
  })

  it('reports a dropped member as a missing required property', async () => {
    const result = await jsonRepairResult('{ Country: France, V: }', required, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual({ Country: 'France' })
    expect(
      result.errors.some((e) => e.message === 'missing required property')
    ).toBe(true)
  })

  it('does not list an empty member it dropped as discarded text', async () => {
    // Nothing the model wrote is lost, so `discarded` stays clean and `onDiscard: 'throw'`
    // does not throw on a drop the caller asked for.
    const result = await jsonRepairResult('{ Country: France, V: }', flat, {
      emptyValue: 'drop',
      onDiscard: 'throw',
    })
    expect(result.value).toStrictEqual({ Country: 'France' })
    expect(result.discarded).toEqual([])
  })

  it('leaves an empty string the model wrote alone, in every mode', async () => {
    for (const emptyValue of ['keep', 'drop', 'null'] as const) {
      const result = await jsonRepairResult(
        '{ "Country": "France", "V": "" }',
        flat,
        { emptyValue }
      )
      expect(result.value).toStrictEqual({ Country: 'France', V: '' })
      expect(result.flags).not.toContain('empty-value-created')
      expect(result.flags).not.toContain('empty-value-dropped')
    }
  })

  it('reads valid JSON exactly like JSON.parse, and names no decision on it', async () => {
    const text = '{ "Country": "France", "V": "" }'
    expect(await jsonRepair(text, flat)).toStrictEqual(JSON.parse(text))
  })

  it('applies the same rule to a key kept by `dangling: false`', async () => {
    const kept = await jsonRepairResult('{ V }', flat, { dangling: false })
    expect(kept.value).toStrictEqual({ V: '' })
    expect(kept.flags).toContain('empty-value-created')

    const dropped = await jsonRepairResult('{ V }', flat, {
      dangling: false,
      emptyValue: 'drop',
    })
    expect(dropped.value).toStrictEqual({})
    expect(dropped.flags).toContain('empty-value-dropped')
  })

  it('applies the rule to a member cut off at the end of the text', async () => {
    // `{"V":` is the same statement read at the end of the document. `keep` leaves whatever
    // the parse produced there, which today is a key with no value behind it; `drop` and
    // `null` make that key say what it means instead.
    const kept = await jsonRepairResult('{ "V":', flat)
    expect(Object.keys(kept.value)).toEqual(['V'])
    expect(kept.value.V).toBeUndefined()
    expect(kept.flags).not.toContain('empty-value-created')

    const dropped = await jsonRepairResult('{ "V":', flat, {
      emptyValue: 'drop',
    })
    expect(Object.keys(dropped.value)).toEqual([])
    expect(dropped.flags).toContain('empty-value-dropped')

    const nulled = await jsonRepairResult('{ "V":', flat, {
      emptyValue: 'null',
    })
    expect(nulled.value).toStrictEqual({ V: null })
    expect(nulled.flags).toContain('empty-value-created')
  })

  it('applies the rule one level down, to a member of a nested object', async () => {
    const nested = {
      type: 'object',
      properties: {
        inner: {
          type: 'object',
          properties: { a: { type: 'string' }, V: { type: 'string' } },
        },
      },
    }
    const result = await jsonRepairResult('{ inner: { a: x, V: } }', nested, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual({ inner: { a: 'x' } })
    expect(result.flags).toContain('empty-value-dropped')
  })

  it('applies the rule to a member of a record read out of a declared list', async () => {
    const list = {
      type: 'array',
      items: {
        type: 'object',
        properties: { a: { type: 'string' }, V: { type: 'string' } },
      },
    }
    const result = await jsonRepairResult('{ a: x, V: }', list, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual([{ a: 'x' }])
    expect(result.flags).toContain('empty-value-dropped')
  })

  it('never gives a value to a key the model never mentioned', async () => {
    for (const emptyValue of ['keep', 'drop', 'null'] as const) {
      const result = await jsonRepairResult('{ Country: France }', flat, {
        emptyValue,
      })
      expect(result.value).toStrictEqual({ Country: 'France' })
      expect(Object.keys(result.value)).toEqual(['Country'])
      expect(result.flags).not.toContain('empty-value-created')
      expect(result.flags).not.toContain('empty-value-dropped')
    }
  })

  it('never invents a container for a declared array or object', async () => {
    const typed = {
      type: 'object',
      properties: {
        list: { type: 'array', items: { type: 'number' } },
        V: { type: 'string' },
      },
    }
    const result = await jsonRepairResult('{ list: , V: x }', typed, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual({ V: 'x' })
  })

  it('does not name a member that carried a value', async () => {
    const result = await jsonRepairResult('{ Country: France, V: yes }', flat, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual({ Country: 'France', V: 'yes' })
    expect(result.flags).not.toContain('empty-value-dropped')
  })

  it('is decided after the fragment is chosen, so the switch cannot move the ranking', async () => {
    // Both fragments are short of something. The first one only lacks a value, so it wins
    // today; applying `drop` while parsing would give it a `missing required property`
    // error of its own and hand the choice to the second fragment.
    const text = '{ Country: France, V: }\n{ Country: Germany }'
    const kept = await jsonRepairResult(text, required)
    const dropped = await jsonRepairResult(text, required, {
      emptyValue: 'drop',
    })
    expect(kept.value).toStrictEqual({ Country: 'France', V: '' })
    expect(dropped.value).toStrictEqual({ Country: 'France' })
    expect(dropped.flags).not.toContain('ambiguous-candidates')
  })
})

describe('the empty-value convention shares its report with the content one', () => {
  it('reports a required field satisfied by "" on text that parses strictly', async () => {
    // `empty-required` has always been the report for a Schema-valid placeholder, but it was
    // only ever produced while ranking fragments. Text that needs no repair is still the
    // same content failure, and the caller watching for it is owed it either way.
    const result = await jsonRepairResult(
      '{ "Country": "France", "V": "" }',
      required
    )
    expect(result.flags).toContain('empty-required')
    expect(result.flags).not.toContain('empty-value-created')
  })

  it('names a created value and an empty required field separately', async () => {
    // One flag says what the value is worth, the other says where it came from. A model that
    // wrote `""` itself gets the first alone.
    const result = await jsonRepairResult('{ Country: France, V: }', required)
    expect(result.flags).toContain('empty-required')
    expect(result.flags).toContain('empty-value-created')
  })
})
