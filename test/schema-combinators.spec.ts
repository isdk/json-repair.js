import { describe, it, expect } from 'vitest'
import { jsonRepair, SchemaWalker, validateValue } from '../src/index.js'

/**
 * `allOf` / `anyOf` / `oneOf` describe a value the Schema allows, so they have to be read
 * before deciding what that value is.
 *
 * Reported symptom:
 *   schema declares `{ anyOf: [{ type: 'string' }] }` for `"Population in millions"`
 *   `{"Population in millions": 12}`
 *     -> { "Population in millions": 12 }   // the number, although the Schema said string
 *
 * Root cause: `SchemaWalker.getSchemaForPath()` walks `properties` / `items` and stops. It
 * never opens a combinator, so the node it hands back is `{ anyOf: [...] }`. `coerceValue()`
 * reads `type`, finds nothing, and returns the scalar untouched - the same document that
 * coerces under `{ type: 'string' }` does not under `{ anyOf: [{ type: 'string' }] }`, and
 * `validateValue()` stays silent about it too.
 *
 * The contract these tests pin: **the combinator keywords are flattened into the level they
 * describe** before the parser or the validator reads it.
 *
 * - `allOf` - every branch applies, so the branches merge into the level: types, declared
 *   properties, items, and their constraints.
 * - `anyOf` / `oneOf` - one branch applies, so what merges is what a level can be for
 *   navigation: the types it may hold, the property names it may declare, its `items`, its
 *   listed values. A branch's own constraints (`pattern`, bounds, `required`) describe only
 *   that branch, so they are not folded in: merging them would invent errors the Schema does
 *   not make.
 */

const WRAPPERS = ['allOf', 'anyOf', 'oneOf'] as const

describe('coercion sees through the combinators', () => {
  it.each(WRAPPERS)(
    'a declared string reached through %s stringifies the number',
    async (wrapper) => {
      const schema = {
        type: 'object',
        properties: {
          'Population in millions': { [wrapper]: [{ type: 'string' }] },
        },
      }
      const result: any = await jsonRepair(
        '{ "Population in millions": 12 }',
        schema
      )
      expect(result['Population in millions']).toBe('12')
      expect(typeof result['Population in millions']).toBe('string')
    }
  )

  it('keeps the digits the document wrote when a branch adds constraints', async () => {
    const schema = {
      type: 'object',
      properties: {
        zip: { type: 'string', allOf: [{ pattern: '^\\d+$' }] },
      },
    }
    expect(await jsonRepair('{ zip: 01234 }', schema)).toEqual({
      zip: '01234',
    })
  })

  it.each(WRAPPERS)(
    'coerces inside a level that is an object only because %s says so',
    async (wrapper) => {
      const schema = {
        [wrapper]: [
          {
            type: 'object',
            properties: {
              Population: { type: 'string' },
              Country: { type: 'string' },
            },
          },
        ],
      }
      expect(await jsonRepair('Population: 12, Country: CN', schema)).toEqual({
        Population: '12',
        Country: 'CN',
      })
    }
  )

  it.each([
    ['{ user: { name: 12 } }', { user: { name: '12' } }],
    ['{ user: { id: "7" } }', { user: { id: 7 } }],
  ])('navigates the structure a branch declares: %s', async (input, want) => {
    const schema = {
      type: 'object',
      properties: {
        user: {
          anyOf: [
            { type: 'object', properties: { name: { type: 'string' } } },
            { type: 'object', properties: { id: { type: 'integer' } } },
          ],
        },
      },
    }
    expect(await jsonRepair(input, schema)).toEqual(want)
  })

  it('coerces array items declared inside a branch', async () => {
    const schema = {
      type: 'object',
      properties: {
        list: { type: 'array', items: { anyOf: [{ type: 'string' }] } },
      },
    }
    expect(await jsonRepair('{ list: [12, 007] }', schema)).toEqual({
      list: ['12', '007'],
    })
  })

  it('treats a key declared inside a branch as a greedy breakpoint', async () => {
    const schema = {
      type: 'object',
      anyOf: [
        {
          properties: {
            Capital: { type: 'string' },
            'Official language': { type: 'string' },
          },
        },
      ],
    }
    expect(
      await jsonRepair(
        '{ Capital: Berlin, Official language: Italian }',
        schema
      )
    ).toEqual({ Capital: 'Berlin', 'Official language': 'Italian' })
  })

  it('fuzzy-matches a key declared inside a branch', async () => {
    const schema = {
      type: 'object',
      oneOf: [{ properties: { userName: { type: 'string' } } }],
    }
    expect(
      await jsonRepair('{ user_name: 12 }', schema, { keyMatching: true })
    ).toEqual({ userName: '12' })
  })

  it('lists the values every branch lists, and matches a spelling of them', async () => {
    const schema = {
      type: 'object',
      properties: {
        status: { anyOf: [{ enum: ['processing'] }, { enum: ['completed'] }] },
      },
    }
    expect(await jsonRepair('{ status: Completed! }', schema)).toEqual({
      status: 'completed',
    })
  })

  it('resolves a $ref used as a branch', async () => {
    const schema = {
      type: 'object',
      properties: { v: { anyOf: [{ $ref: '#/definitions/text' }] } },
      definitions: { text: { type: 'string' } },
    }
    expect(await jsonRepair('{ v: 12 }', schema)).toEqual({ v: '12' })
  })

  it.each([
    [
      '{ name: 12, child: { name: 34 } }',
      { name: '12', child: { name: '34' } },
    ],
    [
      '{ name: 12, child: { name: 34, child: { name: 56 } } }',
      { name: '12', child: { name: '34', child: { name: '56' } } },
    ],
  ])(
    'flattens a recursive Schema without losing it: %s',
    async (input, want) => {
      const schema = {
        type: 'object',
        allOf: [{ properties: { name: { type: 'string' } } }],
        properties: { child: { $ref: '#' } },
      }
      expect(await jsonRepair(input, schema)).toEqual(want)
    }
  )

  it('leaves a value another branch already allows alone', async () => {
    const schema = {
      type: 'object',
      properties: {
        v: { anyOf: [{ type: 'string' }, { type: 'number' }] },
      },
    }
    const result: any = await jsonRepair('{ v: 12 }', schema)
    expect(result.v).toBe(12)
    expect(typeof result.v).toBe('number')
  })

  it('does not coerce when coerceTypes is off, combinator or not', async () => {
    const schema = {
      type: 'object',
      properties: { v: { anyOf: [{ type: 'string' }] } },
    }
    const result: any = await jsonRepair('{ v: 12 }', schema, {
      coerceTypes: false,
    })
    expect(result.v).toBe(12)
  })
})

describe('validateValue sees through the combinators', () => {
  it('reports the type a branch declares', async () => {
    const walker = await SchemaWalker.create({
      type: 'object',
      properties: { v: { anyOf: [{ type: 'string' }] } },
    })
    expect(validateValue({ v: 12 }, walker)).toEqual([
      { path: ['v'], message: 'expected string, got number' },
    ])
    expect(validateValue({ v: 'x' }, walker)).toEqual([])
  })

  it('does not report a value another branch allows', async () => {
    const walker = await SchemaWalker.create({
      type: 'object',
      properties: { v: { anyOf: [{ type: 'string' }, { type: 'number' }] } },
    })
    expect(validateValue({ v: 12 }, walker)).toEqual([])
  })

  it('applies the constraints of every allOf branch', async () => {
    const walker = await SchemaWalker.create({
      type: 'object',
      properties: {
        zip: { type: 'string', allOf: [{ pattern: '^\\d+$' }] },
      },
    })
    expect(validateValue({ zip: 'ab' }, walker)).toEqual([
      { path: ['zip'], message: 'does not match pattern ^\\d+$' },
    ])
    expect(validateValue({ zip: '12' }, walker)).toEqual([])
  })

  it('requires what allOf requires, but not what anyOf requires', async () => {
    const merged = await SchemaWalker.create({
      type: 'object',
      allOf: [{ required: ['a'] }],
    })
    expect(validateValue({}, merged)).toEqual([
      { path: ['a'], message: 'missing required property' },
    ])

    const oneOfThem = await SchemaWalker.create({
      type: 'object',
      anyOf: [{ required: ['a'] }],
    })
    expect(validateValue({}, oneOfThem)).toEqual([])
  })

  it('does not borrow a branch constraint that only that branch makes', async () => {
    const walker = await SchemaWalker.create({
      type: 'object',
      properties: { v: { anyOf: [{ pattern: '^\\d+$' }] } },
    })
    expect(validateValue({ v: 'abc' }, walker)).toEqual([])
  })
})

describe('the caller Schema stays as it was written', () => {
  it('does not rewrite the combinators it was handed', async () => {
    const schema = {
      type: 'object',
      properties: {
        v: { anyOf: [{ type: 'string' }] },
        'Population in millions': { type: 'string' },
      },
    }
    const walker = await SchemaWalker.create(schema)
    expect(schema.properties.v).toEqual({ anyOf: [{ type: 'string' }] })
    expect(walker.getSchemaForPath(['v'])).toEqual({ type: 'string' })
  })
})
