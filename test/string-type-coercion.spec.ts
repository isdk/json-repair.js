import { describe, it, expect } from 'vitest'
import { jsonRepair } from '../src/index.js'

/**
 * `coerceTypes` has to honour a declared `type: 'string'` as well.
 *
 * Until now `coerceValue()` only moved values towards `number` / `integer` / `boolean` /
 * `null` / `enum`, so a scalar that does not match the declared `string` was handed back
 * unchanged: `{ Population: 12 }` against `{ type: 'string' }` produced the *number* 12,
 * while the greedy-capture path produced the string `'12'` - the same document therefore
 * changed JS type depending on whether the strict parse happened to succeed.
 *
 * Two rules these tests pin down:
 *
 * - A declared `string` turns a scalar number/boolean into its text.
 * - The text is the one from the document, not the round-tripped number: `{ zip: 01234 }`
 *   becomes `'01234'`, not `'1234'`, because a Schema that declares `string` is how a
 *   caller protects leading zeros, IDs and phone numbers.
 */
const stringSchema = {
  type: 'object',
  properties: { Population: { type: 'string' } },
}

describe('coerceTypes: type "string"', () => {
  it('reads the word "null" as null where a union allows null', async () => {
    const schema = {
      type: 'object',
      properties: { v: { type: ['integer', 'null'] } },
    }
    expect(await jsonRepair('{ v: "null" }', schema)).toEqual({ v: null })
    expect(await jsonRepair('{ v: 3 }', schema)).toEqual({ v: 3 })
    expect(await jsonRepair('{ v: "three" }', schema)).toEqual({ v: 'three' })
  })

  it.each([
    ['{ Population: 12 }', '12'],
    ['{"Population": 12}', '12'],
    ['Population: 12', '12'],
    ['{ Population: 12.5 }', '12.5'],
    ['{ Population: -3 }', '-3'],
  ])('stringifies a number: %s', async (input, expected) => {
    const result = await jsonRepair(input, stringSchema)
    expect(result.Population).toBe(expected)
    expect(typeof result.Population).toBe('string')
  })

  it('stringifies booleans', async () => {
    const schema = {
      type: 'object',
      properties: { flag: { type: 'string' } },
    }
    expect(await jsonRepair('{ flag: true }', schema)).toEqual({ flag: 'true' })
    expect(await jsonRepair('{ flag: false }', schema)).toEqual({
      flag: 'false',
    })
  })

  it.each([
    ['{ id: 01234 }', '01234'],
    ['{ id: 007 }', '007'],
    ['{ id: +5 }', '+5'],
    ['{ id: .5 }', '.5'],
    ['{ id: 5. }', '5.'],
    ['{ id: 1e3 }', '1e3'],
    ['{ id: 0 }', '0'],
  ])(
    'keeps the digits exactly as the document wrote them: %s',
    async (input, expected) => {
      const schema = { type: 'object', properties: { id: { type: 'string' } } }
      const result: any = await jsonRepair(input, schema)
      expect(result.id).toBe(expected)
    }
  )

  it('protects a leading zero in an id declared as string', async () => {
    const schema = {
      type: 'object',
      properties: { zip: { type: 'string' }, phone: { type: 'string' } },
    }
    expect(
      await jsonRepair('{ zip: 01234, phone: 00861380000 }', schema)
    ).toEqual({ zip: '01234', phone: '00861380000' })
  })

  it.each([
    ['{ Population: "12 million" }', '12 million'],
    ['{ Population: 12 million }', '12 million'],
    ['{ Population: "12,000" }', '12,000'],
  ])(
    'leaves text that is already a string alone: %s',
    async (input, expected) => {
      const result = await jsonRepair(input, stringSchema)
      expect(result.Population).toBe(expected)
    }
  )

  it('does not stringify when coerceTypes is off', async () => {
    const result = await jsonRepair('{ Population: 12 }', stringSchema, {
      coerceTypes: false,
    })
    expect(result.Population).toBe(12)
  })

  it.each([
    [['string', 'number'], 12],
    [['string', 'null'], null],
  ])(
    'leaves a value that already matches one declared union member: %s',
    async (type, value) => {
      const schema = {
        type: 'object',
        properties: { Population: { type } },
      }
      const result = await jsonRepair(`{ Population: ${value} }`, schema)
      expect(result.Population).toBe(value)
    }
  )

  it('does not turn a null into the text "null"', async () => {
    const result = await jsonRepair('{ Population: null }', stringSchema)
    expect(result.Population).toBe(null)
  })

  it('does not stringify a structure that was parsed as an object or array', async () => {
    const schema = {
      type: 'object',
      properties: { Population: { type: 'string' } },
    }
    const object = await jsonRepair('{ Population: { value: 1 } }', schema)
    expect(object.Population).toEqual({ value: 1 })

    const array = await jsonRepair('{ Population: [1, 2] }', schema)
    expect(array.Population).toEqual([1, 2])
  })

  it('coerces array items declared as string', async () => {
    const schema = {
      type: 'object',
      properties: { list: { type: 'array', items: { type: 'string' } } },
    }
    expect(await jsonRepair('{ list: [12, 007] }', schema)).toEqual({
      list: ['12', '007'],
    })
  })

  it('still lets enum matching win over stringification', async () => {
    const schema = {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['processing', 'completed'] },
      },
    }
    expect(await jsonRepair('{ status: Processing! }', schema)).toEqual({
      status: 'processing',
    })
  })

  it('keeps number coercion working in the other direction', async () => {
    const schema = {
      type: 'object',
      properties: { Population: { type: 'number' } },
    }
    const result = await jsonRepair(
      '{ Population: "about 1,200 people" }',
      schema
    )
    expect(result.Population).toBe(1200)
  })
})
