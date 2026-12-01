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
