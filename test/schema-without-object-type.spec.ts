import { describe, it, expect } from 'vitest'
import { jsonRepair } from '../src/index.js'

/**
 * A level is an object when the Schema describes object keywords, not only when it spells
 * out `type: 'object'`.
 *
 * `SchemaWalker` already navigates on `type === 'object' || properties`, but
 * `RepairParser.consumeValue()` recognised an implicit (brace-less) object only when
 * `type` was literally `'object'`. A Schema that declares `properties` without `type`
 * therefore sent the whole document down the scalar path and the repair returned `''` -
 * the input was lost without any error.
 */
describe('Schema levels that omit type: "object"', () => {
  it('repairs a brace-less document against a properties-only root Schema', async () => {
    const schema = {
      properties: {
        Population: { type: 'string' },
        Country: { type: 'string' },
      },
    }
    expect(await jsonRepair('Population: 12, Country: CN', schema)).toEqual({
      Population: '12',
      Country: 'CN',
    })
  })

  it('does not change what a Schema without any object keywords does', async () => {
    // no `type`, no `properties`: the level stays free-form and the document keeps its shape
    expect(await jsonRepair('{ Population: 12 }', {})).toEqual({
      Population: 12,
    })
    expect(await jsonRepair('{ Population: 12 }')).toEqual({ Population: 12 })
  })

  it('applies coercion at a properties-only level', async () => {
    const schema = {
      properties: {
        Population: { type: 'integer' },
        active: { type: 'boolean' },
      },
    }
    expect(
      await jsonRepair('Population: "1,200", active: yes', schema)
    ).toEqual({
      Population: 1200,
      active: true,
    })
  })

  it('walks into a nested level that omits type', async () => {
    const schema = {
      type: 'object',
      properties: {
        stats: { properties: { Population: { type: 'string' } } },
      },
    }
    expect(await jsonRepair('{ stats: { Population: 12 } }', schema)).toEqual({
      stats: { Population: '12' },
    })
    expect(
      await jsonRepair('{ stats: { Population: 12, Area: 5 } }', {
        type: 'object',
        properties: {
          stats: {
            properties: {
              Population: { type: 'string' },
              Area: { type: 'number' },
            },
          },
        },
      })
    ).toEqual({ stats: { Population: '12', Area: 5 } })
  })

  it('still requires a key-shaped token to open the implicit object', async () => {
    // A properties-only Schema must not turn a plain scalar document into an object.
    const schema = { properties: { Population: { type: 'string' } } }
    expect(await jsonRepair('42', schema)).toBe(42)
    expect(await jsonRepair('"just text"', schema)).toBe('just text')
  })
})
