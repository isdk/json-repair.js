import { describe, it, expect } from 'vitest'
import { jsonRepair } from '../src/index.js'

/**
 * A comma that closes the last entry of an *implicit* (brace-less) object is a structural
 * delimiter, even though nothing follows it.
 *
 * `isAtDelimiter()` only accepted `}` / `]` or a following key after a comma, so in
 * `Population: 12 ,` (a document the LLM ended with a stray comma) the comma was not a
 * boundary. That had two consequences:
 *
 * - the number parsed cleanly by the strict path was thrown away and the value fell back to
 *   greedy capture, so the JS type of the value changed with the punctuation around it;
 * - with no space before the comma, the comma itself was swallowed into the captured text
 *   (`{ Population: 12, }` without braces became `'12,'`).
 *
 * Braced documents already behaved correctly; these tests make the implicit ones agree.
 */
const numberSchema = {
  type: 'object',
  properties: { Population: { type: 'number' }, Country: { type: 'string' } },
}

describe('trailing comma in an implicit object', () => {
  it.each([
    ['Population: 12', 12],
    ['Population: 12,', 12],
    ['Population: 12 ,', 12],
    ['Population: 12 , ', 12],
    ['{ Population: 12, }', 12],
    ['{"Population": 12}', 12],
    ['Population: 12, Country: CN', 12],
  ])(
    'keeps the strict number parse whatever the punctuation: %s',
    async (input, expected) => {
      const result = await jsonRepair(input, numberSchema)
      expect(result.Population).toBe(expected)
      expect(typeof result.Population).toBe('number')
    }
  )

  it('does not swallow the comma into the captured value', async () => {
    const stringSchema = {
      type: 'object',
      properties: { Population: { type: 'string' } },
    }
    expect(await jsonRepair('Population: 12,', stringSchema)).toEqual({
      Population: '12',
    })
    expect(
      await jsonRepair('name: Ada,', {
        type: 'object',
        properties: { name: { type: 'string' } },
      })
    ).toEqual({ name: 'Ada' })
  })

  it('captures the value up to the comma when the value itself is prose', async () => {
    const schema = {
      type: 'object',
      properties: { note: { type: 'string' } },
    }
    expect(await jsonRepair('note: see the README,', schema)).toEqual({
      note: 'see the README',
    })
  })

  it('does not invent an extra property from the trailing comma', async () => {
    expect(
      await jsonRepair('Population: 12, Country: CN,', numberSchema)
    ).toEqual({ Population: 12, Country: 'CN' })
    expect(await jsonRepair('{ Population: 12, }', numberSchema)).toEqual({
      Population: 12,
    })
  })

  it('keeps a comma that is genuinely part of the value', async () => {
    const schema = {
      type: 'object',
      properties: { Population: { type: 'string' } },
    }
    expect(await jsonRepair('{ Population: 12,000 }', schema)).toEqual({
      Population: '12,000',
    })
  })

  it('still terminates arrays with a trailing comma', async () => {
    const schema = {
      type: 'object',
      properties: { list: { type: 'array', items: { type: 'number' } } },
    }
    expect(await jsonRepair('{ list: [1, 2,] }', schema)).toEqual({
      list: [1, 2],
    })
  })
})
