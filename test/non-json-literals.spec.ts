import { describe, expect, it } from 'vitest'

import { jsonRepair, jsonRepairResult } from '../src/index.js'

/**
 * A token written without quotes is not a string in any JSON dialect, so `ok: True` is the
 * model meaning `true` rather than the word `True`. Which dialects a model can write is the
 * caller's business - a model trained on JavaScript does not produce `None` - so the reading
 * is selectable, and a Schema that names the type outranks every dialect.
 */
describe('bare tokens that are a literal of another language', () => {
  it('reads the literals a Python model writes', async () => {
    expect(await jsonRepair('{ ok: True, done: False, miss: None }')).toEqual({
      ok: true,
      done: false,
      miss: null,
    })
  })

  it('reads undefined as missing', async () => {
    expect(await jsonRepair('{ miss: undefined }')).toEqual({ miss: null })
  })

  it('leaves NaN as the text it spells - no JSON number can carry it', async () => {
    expect(await jsonRepair('{ ratio: NaN }')).toEqual({ ratio: 'NaN' })
    const result = await jsonRepairResult('{ ratio: NaN }', {
      type: 'object',
      properties: { ratio: { type: 'number' } },
    })
    expect(result.value).toEqual({ ratio: 'NaN' })
    expect(result.errors.map((e) => e.message)).toContain(
      'expected number, got string'
    )
  })

  it('says that a literal was read', async () => {
    expect((await jsonRepairResult('{ ok: True }')).flags).toContain(
      'non-json-literal'
    )
  })

  it("literals: ['python'] leaves the JavaScript token as written", async () => {
    expect(
      await jsonRepair('{ miss: undefined }', undefined, {
        literals: ['python'],
      })
    ).toEqual({ miss: 'undefined' })
    expect(
      await jsonRepair('{ ok: True }', undefined, { literals: ['python'] })
    ).toEqual({ ok: true })
  })

  it("literals: ['js'] leaves the Python tokens as written", async () => {
    expect(
      await jsonRepair('{ ok: True, u: undefined }', undefined, {
        literals: ['js'],
      })
    ).toEqual({ ok: 'True', u: null })
  })

  it('literals: false reads nothing but JSON', async () => {
    expect(
      await jsonRepair('{ ok: True, miss: None }', undefined, {
        literals: false,
      })
    ).toEqual({ ok: 'True', miss: 'None' })
  })

  it('an empty list reads nothing but JSON either', async () => {
    expect(
      await jsonRepair('{ ok: True }', undefined, { literals: [] })
    ).toEqual({ ok: 'True' })
  })

  it('reads the literals inside a list', async () => {
    expect(await jsonRepair('[True, None, undefined]')).toEqual([
      true,
      null,
      null,
    ])
    expect(
      await jsonRepair('{ flags: [True, False] }', {
        type: 'object',
        properties: { flags: { type: 'array', items: { type: 'boolean' } } },
      })
    ).toEqual({ flags: [true, false] })
  })

  it('reads only the exact token, not a spelling close to it', async () => {
    expect(await jsonRepair('{ ok: TRUE, miss: NONE, done: true_ }')).toEqual({
      ok: 'TRUE',
      miss: 'NONE',
      done: 'true_',
    })
  })

  it('a Schema that names a type still outranks the dialects with coercion off', async () => {
    // `coerceTypes: false` turns the Schema off; it does not hand the value to the dialects.
    expect(
      await jsonRepair(
        '{ ok: True }',
        {
          type: 'object',
          properties: { ok: { type: 'boolean' } },
        },
        { coerceTypes: false }
      )
    ).toEqual({ ok: 'True' })
  })

  it('a value the Schema lists as allowed is read from the dialect too', async () => {
    // The Schema is the authority, and here the two agree: `null` is what it asks for.
    expect(
      await jsonRepair('{ c: None, flag: True }', {
        type: 'object',
        properties: { c: { const: null }, flag: { enum: ['x', 'yes', true] } },
      })
    ).toEqual({ c: null, flag: true })
    // Where the Schema lists the word instead, the word is what it gets.
    expect(
      await jsonRepair('{ e: None }', {
        type: 'object',
        properties: { e: { enum: ['None', 'x'] } },
      })
    ).toEqual({ e: 'None' })
  })

  it('the type the Schema declares outranks every dialect', async () => {
    const schema = {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        note: { type: 'string' },
        miss: { type: ['string', 'null'] },
      },
    }
    expect(
      await jsonRepair('{ ok: True, note: None, miss: None }', schema)
    ).toEqual({ ok: true, note: 'None', miss: 'None' })
  })

  it('a quoted word is always a string, whatever the dialects allow', async () => {
    expect(await jsonRepair('{ answer: "True", status: \'None\' }')).toEqual({
      answer: 'True',
      status: 'None',
    })
  })

  it('a key is never a literal', async () => {
    expect(await jsonRepair('{ None: 1, True: 2 }')).toEqual({
      None: 1,
      True: 2,
    })
  })

  it('text that merely starts with a literal stays text', async () => {
    expect(await jsonRepair('{ note: None-ish }')).toEqual({
      note: 'None-ish',
    })
    expect(await jsonRepair('{ note: True story }')).toEqual({
      note: 'True story',
    })
  })

  it('reads valid JSON exactly like JSON.parse', async () => {
    const text = '{"a": true, "b": null, "c": "True"}'
    expect(await jsonRepair(text)).toEqual(JSON.parse(text))
  })
})

/**
 * JSON's own literals are read whole, like the dialect literals above are. A token that merely
 * begins with one is the text the model wrote: `n` is not `null`, and reading it as one invents
 * a missing value where the document had a word - the mistake is invisible, because `null` is
 * what a truncated answer usually looks like.
 */
describe('JSON literals are matched as whole tokens', () => {
  it('reads the literals themselves', async () => {
    expect(await jsonRepair('{ a: null, b: true, c: false }')).toEqual({
      a: null,
      b: true,
      c: false,
    })
  })

  it('does not read a shorter prefix as null', async () => {
    expect(await jsonRepair('{ a: n }')).toEqual({ a: 'n' })
    expect(await jsonRepair('{ a: nu }')).toEqual({ a: 'nu' })
    expect(await jsonRepair('{ a: null, b: n }')).toEqual({ a: null, b: 'n' })
  })

  it('does not read a longer word as a literal', async () => {
    expect(await jsonRepair('{ a: nullify, b: 2 }')).toEqual({
      a: 'nullify',
      b: 2,
    })
    expect(await jsonRepair('{ a: truly, b: falsy }')).toEqual({
      a: 'truly',
      b: 'falsy',
    })
  })

  it('a cut-off literal at the end of the document stays a literal', async () => {
    expect(await jsonRepair('{ a: nul')).toEqual({ a: 'nul' })
  })
})
