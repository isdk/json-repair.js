/**
 * Greedy capture runs a value into whatever follows it, and coercing that value to a number
 * then gives up the text around the numeric token. When the text it gives up is a unit, that
 * is the coercion working (`约 1,200.50 元` -> 1200.5). When it is a sentence the model wrote
 * after the value, the sentence is gone from the value, the flags and `discarded` alike:
 * `errors: [] flags: [] discarded: []` reads as a perfect parse of text that was thrown away.
 *
 * The rule these tests lock in: coercion that gives up text is always flagged
 * (`coerced-text-dropped`), and the text itself is listed in `discarded` only when it reads as
 * prose rather than as a qualifier - so `onDiscard: 'throw'` keeps meaning "no content went
 * missing" instead of "the document contained no units".
 */
import { describe, expect, it } from 'vitest'
import { jsonRepair, jsonRepairResult } from '../src/index.js'

const person = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'number' },
  },
  required: ['name', 'age'],
}

const oneNumber = {
  type: 'object',
  properties: { a: { type: 'number' } },
}

describe('coercion reports the text it gives up', () => {
  it('does not let prose written inside the braces disappear', async () => {
    const result = await jsonRepairResult(
      '{ name: Noah, age: 30\n\nHope this helps!}',
      person
    )
    expect(result.value).toEqual({ name: 'Noah', age: 30 })
    expect(result.errors).toEqual([])
    // The report this behaviour answers: nothing said a sentence went away.
    expect(result.flags).toContain('coerced-text-dropped')
    expect(result.discarded).toContain('Hope this helps!')
  })

  it('does not let prose written after a brace-less record disappear', async () => {
    const result = await jsonRepairResult(
      'Here you go:\nname: Noah, age: 30\n\nHope this helps!',
      person
    )
    expect(result.value).toEqual({ name: 'Noah', age: 30 })
    expect(result.discarded).toEqual(['Here you go:', 'Hope this helps!'])
    expect(result.flags).toContain('coerced-text-dropped')
  })

  it('reports a quoted value that coercion cut short', async () => {
    // The input is valid JSON: the loss is coercion's alone, and it still has a trace.
    const result = await jsonRepairResult(
      '{"a": "1 Hope this helps!"}',
      oneNumber
    )
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('coerced-text-dropped')
    expect(result.discarded).toEqual(['Hope this helps!'])
  })

  it('reports prose absorbed past a member separator', async () => {
    const result = await jsonRepairResult(
      '{ "a": 1,\n\nHope this helps!}',
      oneNumber
    )
    expect(result.value).toEqual({ a: 1 })
    expect(result.discarded).toContain('Hope this helps!')
  })

  it('reports content longer than a qualifier, spaces or no spaces', async () => {
    const result = await jsonRepairResult(
      '{"a": "1,200 units of something important"}',
      oneNumber
    )
    expect(result.value).toEqual({ a: 1200 })
    expect(result.discarded).toEqual(['units of something important'])
  })

  it('flags a unit the coercion used up, without calling it discarded', async () => {
    const cases = [
      ['{ price: "约 1,200.50 元" }', { price: 1200.5 }],
      ['{ a: "Approx. 1,200.50 USD" }', { a: 1200.5 }],
      ['{ a: "3 items" }', { a: 3 }],
      ['{ a: "92 / 100" }', { a: 92 }],
    ] as const
    for (const [input, expected] of cases) {
      const result = await jsonRepairResult(input, {
        type: 'object',
        properties: Object.fromEntries(
          Object.keys(expected).map((key) => [key, { type: 'number' }])
        ),
      })
      expect(result.value).toEqual(expected)
      expect(result.flags).toContain('coerced-text-dropped')
      expect(result.discarded).toEqual([])
    }
  })

  it('keeps `onDiscard: throw` meaning "no content went missing"', async () => {
    // Prose swallowed by a value: refuse.
    await expect(
      jsonRepair('{ name: Noah, age: 30\n\nHope this helps!}', person, {
        onDiscard: 'throw',
      })
    ).rejects.toThrow(/Hope this helps!/)
    // A unit: the coercion is doing its documented job, so it must not refuse.
    expect(
      await jsonRepair('{ a: "Approx. 1,200.50 USD" }', oneNumber, {
        onDiscard: 'throw',
      })
    ).toEqual({ a: 1200.5 })
  })
})

describe('the flag stays off where nothing is given up', () => {
  it('says nothing about a coercion that used the whole token', async () => {
    const cases: [string, any][] = [
      ['{"a": "42"}', oneNumber],
      ['{ a: 42 }', oneNumber],
      [
        '{ ok: "yes" }',
        { type: 'object', properties: { ok: { type: 'boolean' } } },
      ],
      [
        '{ status: "Processing!" }',
        { type: 'object', properties: { status: { enum: ['processing'] } } },
      ],
      [
        '{ id: 01234 }',
        { type: 'object', properties: { id: { type: 'string' } } },
      ],
    ]
    for (const [input, schema] of cases) {
      const result = await jsonRepairResult(input, schema)
      expect(result.flags).not.toContain('coerced-text-dropped')
      expect(result.discarded).toEqual([])
    }
  })

  it('says nothing when coercion is off', async () => {
    const result = await jsonRepairResult(
      '{ name: Noah, age: 30\n\nHope this helps!}',
      person,
      { coerceTypes: false }
    )
    expect(result.flags).not.toContain('coerced-text-dropped')
  })

  it('leaves a document that parses cleanly reporting nothing', async () => {
    const input = '{"a": 1, "b": "1,200.50"}'
    const result = await jsonRepairResult(input, {
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'string' } },
    })
    expect(result.value).toEqual(JSON.parse(input))
    expect(result.flags).toEqual([])
    expect(result.discarded).toEqual([])
  })
})
