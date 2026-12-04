import { describe, expect, it } from 'vitest'

import { KEY_SEPARATORS, SchemaWalker, jsonRepair } from '../src/index.js'

/**
 * `keyMatching` describes how the Schema's names may be spelled, so it belongs to the Schema:
 * README states that a reused walker carries it (`SchemaWalker.create(schema, { keyMatching })`).
 *
 * Every reader of the option therefore has to ask the walker for it. The parser's scanner for
 * whitespace-containing declared keys re-derived it from the parser's own options instead, so a
 * walker built with `keyMatching` renamed the keys it could see (`official_language`) while the
 * spaced key next to it (`official language`) stayed inside the value in front of it - the same
 * option written in the same document, read two ways.
 */
const countrySchema = {
  type: 'object',
  properties: {
    Capital: { type: 'string' },
    'Official language': { type: 'string' },
  },
}

const expected = { Capital: 'Berlin', 'Official language': 'Italian' }

describe('keyMatching set on the walker governs the parser too', () => {
  it('reads a spaced key spelled in another case', async () => {
    const walker = await SchemaWalker.create(countrySchema, {
      keyMatching: { forms: ['case'] },
    })
    expect(
      await jsonRepair(
        '{ Capital: Berlin, official language: Italian }',
        walker
      )
    ).toEqual(expected)
  })

  it('reads a spaced key whose separator is written differently', async () => {
    const walker = await SchemaWalker.create(countrySchema, {
      keyMatching: { forms: ['separators'] },
    })
    expect(
      await jsonRepair(
        '{ Capital: Berlin, Official-language: Italian }',
        walker
      )
    ).toEqual(expected)
  })

  it('reads every form when keyMatching is true', async () => {
    const walker = await SchemaWalker.create(countrySchema, {
      keyMatching: true,
    })
    expect(
      await jsonRepair(
        '{ Capital: Berlin, OFFICIAL LANGUAGE: Italian }',
        walker
      )
    ).toEqual(expected)
    expect(
      await jsonRepair(
        '{ Capital: Berlin, official_language: Italian }',
        walker
      )
    ).toEqual(expected)
    expect(
      await jsonRepair('{ Capital: Berlin, OfficialLanguage: Italian }', walker)
    ).toEqual(expected)
  })

  it('reads the alternative spellings declared through aliases', async () => {
    const walker = await SchemaWalker.create(countrySchema, {
      keyMatching: { aliases: { 'Official language': ['Native tongue'] } },
    })
    expect(
      await jsonRepair('{ Capital: Berlin, Native tongue: Italian }', walker)
    ).toEqual(expected)
  })

  it('leaves a spaced key alone when no form is selected', async () => {
    const walker = await SchemaWalker.create(countrySchema)
    expect(
      await jsonRepair(
        '{ Capital: Berlin, official language: Italian }',
        walker
      )
    ).toEqual({ Capital: 'Berlin, official language: Italian' })
  })

  it('still works when the option is passed to the call instead', async () => {
    expect(
      await jsonRepair(
        '{ Capital: Berlin, official language: Italian }',
        countrySchema,
        {
          keyMatching: { forms: ['case'] },
        }
      )
    ).toEqual(expected)
  })

  it('states the separator set it folds, and folds no other character', async () => {
    // A caller narrowing `separators` has to know what it is replacing, and one widening it has
    // to know that a character outside the set is not a separator at all.
    expect(KEY_SEPARATORS).toEqual([' ', '\t', '\n', '\r', '_', '-', '.'])
    const walker = await SchemaWalker.create(
      { type: 'object', properties: { userName: { type: 'string' } } },
      { keyMatching: true }
    )
    expect(await jsonRepair('{ user@name: Ada }', walker)).toEqual({
      'user@name': 'Ada',
    })
  })
})
