import { describe, expect, it } from 'vitest'

import { jsonRepair } from '../src/index.js'

/**
 * A corpus of the way model output actually breaks, taken from the unit cases in Appendix B
 * of 'Self-Healing JSON Generation in Small Language Models'
 * (doi:10.21203/rs.3.rs-11641294/v1). The corpus is external on purpose: it is what another
 * implementation promises, so every case here that we do not pass is a gap we know about
 * rather than one we have not noticed.
 *
 * The `it.fails` block at the bottom is how the open gaps are kept: the body states what the
 * repair should produce, and `fails` says it does not yet. Implement the repair and the case
 * turns into an ordinary test that has to pass.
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
]

describe('broken model output', () => {
  for (const [name, input, expected] of cases) {
    it(`repairs: ${name}`, async () => {
      expect(await jsonRepair(input)).toEqual(expected)
    })
  }
})

describe('open gaps in the same corpus', () => {
  // Closed by `literals` (on by default, and outranked by a Schema that names a type).
  it('reads the literals a Python model writes', async () => {
    expect(await jsonRepair('{ ok: True, miss: None, done: False }')).toEqual({
      ok: true,
      miss: null,
      done: false,
    })
  })

  // `undefined` -> `null` is closed by `literals`. `NaN` stays the text it spells on
  // purpose: no JSON number can carry it, so the reported errors point at the field instead
  // of the parser inventing a value the caller cannot serialise.
  it('reads the literals a JavaScript model writes', async () => {
    expect(await jsonRepair('{ miss: undefined, ratio: NaN }')).toEqual({
      miss: null,
      ratio: 'NaN',
    })
  })

  // Closed by `comments`, which stays off by default: strict JSON has no comments, and
  // skipping one consumes text, so it is the caller's call (see comments.spec.ts).
  it('skips the comments a model adds', async () => {
    expect(
      await jsonRepair('{"a": 1, // first\n "b": 2 /* second */}', undefined, {
        comments: true,
      })
    ).toEqual({ a: 1, b: 2 })
  })

  // The delimiters of the value are kept today (`t = '"The "Best" Paper"'`). The paper drops
  // the opening quote and keeps the inner ones. Where the Schema *declares* the level's
  // property names, this library deliberately keeps ambiguous text inside the value instead
  // (see 'How Property Boundaries Are Detected' in the README).
  it.fails('keeps a string whose quotes were never closed', async () => {
    expect(await jsonRepair('{"t": "The "Best" Paper", "y": 2020}')).toEqual({
      t: 'The "Best" Paper',
      y: 2020,
    })
  })

  // Closed by `dangling` (on by default): the fragment at the end is reported in
  // `discarded` instead of being written into the field before it.
  it('ends the document where the output was cut off', async () => {
    expect(await jsonRepair('{"a": 1, "b')).toEqual({ a: 1 })
  })
})
