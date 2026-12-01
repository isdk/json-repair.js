import { describe, expect, it } from 'vitest'

import { jsonRepair } from '../src/index.js'

/**
 * A corpus of the way model output actually breaks, taken from the unit cases in Appendix B
 * of 'Self-Healing JSON Generation in Small Language Models'
 * (doi:10.21203/rs.3.rs-11641294/v1). The corpus is external on purpose: it is what another
 * implementation promises, so every case here that we did not pass was a gap we knew about
 * rather than one we had not noticed.
 *
 * The second block is the cases that needed a decision rather than a fix - consuming text the
 * document wrote is not something the parser should do unasked, so those repairs are switches.
 */
const cases: [string, string, any][] = [
  ['Markdown fence', '```json\n{"a": 1}\n```', { a: 1 }],
  [
    'Prose wrapper',
    'Sure! Here is the JSON:\n{"a": 1}\nHope this helps!',
    { a: 1 },
  ],
  ['Trailing commas', '{"a": 1, "b": [1, 2,],}', { a: 1, b: [1, 2] }],
  ['Unquoted tokens', '{a: 1, status: shipped}', { a: 1, status: 'shipped' }],
  ['Missing comma', '{"a": 1\n "b": 2}', { a: 1, b: 2 }],
  [
    'Truncated (array)',
    '{"a": 1, "b": {"c": [1, 2}',
    { a: 1, b: { c: [1, 2] } },
  ],
  ['Truncated (key)', '{"a": 1, "b', { a: 1 }],
  ['Python literals', "{'a': True, 'c': 'O'Brien'}", { a: true, c: "O'Brien" }],
  ['JavaScript literals', '{ miss: undefined }', { miss: null }],
]

describe('broken model output', () => {
  for (const [name, input, expected] of cases) {
    it(`repairs: ${name}`, async () => {
      expect(await jsonRepair(input)).toEqual(expected)
    })
  }
})

describe('repairs the caller opts into', () => {
  // Strict JSON has no comments, and skipping one consumes text: the default reads none.
  it('repairs: comments', async () => {
    expect(
      await jsonRepair('{"a": 1, // first\n "b": 2 /* second */}', undefined, {
        comments: true,
      })
    ).toEqual({ a: 1, b: 2 })
  })

  // Where a quoted value ends when its quote was never closed is a guess unless the Schema
  // names the member that follows; 'keep' (the default) keeps the delimiters instead.
  it('repairs: unescaped quote', async () => {
    const schema = {
      type: 'object',
      properties: { t: { type: 'string' }, y: { type: 'integer' } },
    }
    expect(
      await jsonRepair('{"t": "The "Best" Paper", "y": 2020}', schema, {
        unescapedQuotes: 'declared',
      })
    ).toEqual({ t: 'The "Best" Paper', y: 2020 })
  })
})
