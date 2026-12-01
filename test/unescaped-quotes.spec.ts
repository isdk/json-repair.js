import { describe, expect, it } from 'vitest'

import { jsonRepair, jsonRepairResult } from '../src/index.js'

/**
 * A value whose quotes the model never closed - `{"t": "The "Best" Paper", "y": 2020}` - keeps
 * its own delimiters in the content by default, because choosing where the value ends is a
 * guess. It stops being a guess where the Schema names the member that follows, which is what
 * `unescapedQuotes: 'declared'` uses; `'lookahead'` judges by the text alone.
 */
const paper = '{"t": "The "Best" Paper", "y": 2020}'
const papers = {
  type: 'object',
  properties: { t: { type: 'string' }, y: { type: 'integer' } },
  required: ['t'],
}

describe('a quoted value whose quote was never closed', () => {
  it('keeps what the document spells, by default', async () => {
    expect(await jsonRepair(paper)).toEqual({
      t: '"The "Best" Paper"',
      y: 2020,
    })
    expect(await jsonRepair(paper, papers)).toEqual({
      t: '"The "Best" Paper"',
      y: 2020,
    })
  })

  it("'declared' ends the value where the Schema names the next member", async () => {
    expect(
      await jsonRepair(paper, papers, { unescapedQuotes: 'declared' })
    ).toEqual({ t: 'The "Best" Paper', y: 2020 })
  })

  it('says that the boundary was inferred', async () => {
    const result = await jsonRepairResult(paper, papers, {
      unescapedQuotes: 'declared',
    })
    expect(result.flags).toContain('unescaped-quote-inferred')
  })

  it("'declared' infers nothing where the Schema names no key", async () => {
    expect(
      await jsonRepair(paper, undefined, { unescapedQuotes: 'declared' })
    ).toEqual({ t: '"The "Best" Paper"', y: 2020 })
    const partial = {
      type: 'object',
      properties: { t: { type: 'string' } },
    }
    // A Schema that names `t` but never names what follows confirms nothing, so greedy
    // capture reads the value exactly as it always has - damage included.
    expect(
      await jsonRepair(paper, partial, { unescapedQuotes: 'declared' })
    ).toEqual({ t: '"The "Best" Paper", "y": 2020' })
  })

  it("'lookahead' ends it by the shape of the text alone", async () => {
    expect(
      await jsonRepair(paper, undefined, { unescapedQuotes: 'lookahead' })
    ).toEqual({ t: 'The "Best" Paper', y: 2020 })
  })

  it('closes at the bracket that ends the object', async () => {
    expect(
      await jsonRepair('{"t": "The "Best" Paper"}', papers, {
        unescapedQuotes: 'declared',
      })
    ).toEqual({ t: 'The "Best" Paper' })
  })

  it('keeps the escapes inside the value working', async () => {
    expect(
      await jsonRepair('{"t": "line\\n and "end" here", "y": 1}', papers, {
        unescapedQuotes: 'declared',
      })
    ).toEqual({ t: 'line\n and "end" here', y: 1 })
  })

  it('never touches a document that parses', async () => {
    const text = '{"t": "a \\"quoted\\" word", "y": 2}'
    expect(
      await jsonRepair(text, papers, { unescapedQuotes: 'lookahead' })
    ).toEqual(JSON.parse(text))
  })

  it('never cuts a value that carries no second quote', async () => {
    expect(
      await jsonRepair('{"t": "still going', papers, {
        unescapedQuotes: 'lookahead',
      })
    ).toEqual({ t: 'still going' })
  })

  it("the type the Schema declares still wins over the value's shape", async () => {
    const numbers = {
      type: 'object',
      properties: { v: { type: 'integer' }, n: { type: 'string' } },
    }
    expect(
      await jsonRepair('{"v": "12 "34", "n": x}', numbers, {
        unescapedQuotes: 'declared',
      })
    ).toEqual({ v: 12, n: 'x' })
  })

  it('is not about a quote the document escaped', async () => {
    const text = '{ t: "a \\"b c\\" d", y: 1 }'
    expect((await jsonRepairResult(text, papers)).value).toEqual({
      t: 'a "b c" d',
      y: 1,
    })
    expect(
      (await jsonRepairResult(text, papers, { unescapedQuotes: 'lookahead' }))
        .value
    ).toEqual({ t: 'a "b c" d', y: 1 })
  })

  it('loses nothing when the document itself was cut off at a quote', async () => {
    const result = await jsonRepairResult('{"t": "a "b"', papers, {
      unescapedQuotes: 'lookahead',
    })
    expect(result.value.t).toBe('a "b')
    expect(result.discarded).toEqual([])
  })

  it('applies to nested values too', async () => {
    const nested = {
      type: 'object',
      properties: {
        paper: {
          type: 'object',
          properties: { t: { type: 'string' }, y: { type: 'integer' } },
        },
      },
    }
    expect(
      await jsonRepair(
        '{"paper": {"t": "The "Best" Paper", "y": 2020}}',
        nested,
        {
          unescapedQuotes: 'declared',
        }
      )
    ).toEqual({ paper: { t: 'The "Best" Paper', y: 2020 } })
  })
})
