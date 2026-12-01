import { describe, expect, it } from 'vitest'

import { jsonRepair, jsonRepairResult } from '../src/index.js'

/**
 * Output that stopped in the middle of a key: `{"a": 1, "b`. The fragment at the end is not
 * part of the field before it, and keeping it there rewrites a field that was already right.
 */
describe('a document cut off in the middle of a key', () => {
  it('drops the fragment and keeps the field before it', async () => {
    expect(await jsonRepair('{"a": 1, "b')).toEqual({ a: 1 })
  })

  it('drops an unquoted key the same way', async () => {
    expect(await jsonRepair('{"a": 1, b')).toEqual({ a: 1 })
  })

  it('drops a key whose name holds a space', async () => {
    expect(await jsonRepair('{"a": 1, "first name')).toEqual({ a: 1 })
  })

  it('drops a key at the end of a nested object', async () => {
    expect(await jsonRepair('{"a": {"b": 1, "c')).toEqual({ a: { b: 1 } })
  })

  it('drops a key before the brackets that close the document', async () => {
    expect(await jsonRepair('{"a": 1, "b"}')).toEqual({ a: 1 })
    expect(await jsonRepair('[{"a": 1, "b"}]')).toEqual([{ a: 1 }])
  })

  it('reports what was dropped and where it went', async () => {
    const result = await jsonRepairResult('{"a": 1, "b')
    expect(result.flags).toContain('dangling-dropped')
    expect(result.discarded).toEqual(['"b'])
  })

  it('dangling: false puts the fragment back into the field, as earlier versions did', async () => {
    expect(
      await jsonRepair('{"a": 1, "b', undefined, { dangling: false })
    ).toEqual({ a: '1, "b' })
  })

  it('drops the hanging key and keeps the record written beside it', async () => {
    const ac = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          a: { type: 'integer' },
          b: { type: 'integer' },
          c: { type: 'integer' },
        },
      },
    }
    const result = await jsonRepairResult('{"a": 1, "b"} {"c": 2}', ac)
    expect(result.value).toEqual([{ a: 1 }, { c: 2 }])
    expect(result.discarded).toEqual(['"b"'])
    expect(result.flags).toContain('dangling-dropped')
    expect(result.flags).toContain('sibling-objects-merged')

    const twoPeople = await jsonRepairResult(
      '[{"name": "Noah"}, {"name": "Ada", "age"',
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { name: { type: 'string' } },
          required: ['name'],
        },
      }
    )
    expect(twoPeople.value).toEqual([{ name: 'Noah' }, { name: 'Ada' }])
    expect(twoPeople.discarded).toEqual(['"age"'])
  })

  it('drops no key that has its value after it', async () => {
    const ac = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          a: { type: 'integer' },
          b: { type: 'integer' },
          c: { type: 'integer' },
        },
      },
    }
    const whole = await jsonRepairResult('{"a": 1, "b": 2} {"c": 3}', ac)
    expect(whole.value).toEqual([{ a: 1, b: 2 }, { c: 3 }])
    expect(whole.discarded).toEqual([])

    const off = await jsonRepairResult('{"a": 1, "b"} {"c": 2}', ac, {
      dangling: false,
    })
    expect(off.discarded).toEqual([])
    expect(off.flags).not.toContain('dangling-dropped')
  })

  it('onDiscard: throw refuses a repair that dropped a fragment', async () => {
    await expect(
      jsonRepairResult('{"a": 1, "b', undefined, {
        onDiscard: 'throw',
      })
    ).rejects.toThrow(/discarded/)
  })

  it('onDiscard: ignore drops the fragment and says nothing about it', async () => {
    const result = await jsonRepairResult('{"a": 1, "b', undefined, {
      onDiscard: 'ignore',
    })
    expect(result.value).toEqual({ a: 1 })
    expect(result.discarded).toEqual([])
    expect(result.flags).toContain('dangling-dropped')
  })

  it('locate: false still honours the switch', async () => {
    const result = await jsonRepairResult('{"a": 1, "b', undefined, {
      locate: false,
    })
    expect(result.value).toEqual({ a: 1 })
    expect(result.discarded).toEqual(['"b'])
  })

  it('a list keeps a value it was cut off in, and opens a record it was cut off in', async () => {
    const people = {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, age: { type: 'integer' } },
        required: ['name'],
      },
    }
    expect(await jsonRepair('[{"name": "Noah", ', people)).toEqual([
      { name: 'Noah' },
    ])
    const cutRecord = await jsonRepairResult(
      '[{"name": "Noah"}, {"age":',
      people
    )
    expect(cutRecord.value).toEqual([{ name: 'Noah' }, {}])
    expect(
      cutRecord.errors.some((e) => e.message.includes('missing required'))
    ).toBe(true)
  })

  it('leaves a cut-off value alone - that is a value, not a key', async () => {
    expect(await jsonRepair('{"a": "some text')).toEqual({ a: 'some text' })
    expect(await jsonRepair('{"a": 1, "b": "x, "c')).toEqual({
      a: 1,
      b: '"x, "c',
    })
  })

  it('still closes a container that was cut off', async () => {
    expect(await jsonRepair('{"a": 1, "b": [1, 2')).toEqual({ a: 1, b: [1, 2] })
    expect(await jsonRepair('[1, 2, "x')).toEqual([1, 2, 'x'])
  })

  it('still treats a key with a colon and no value as an empty field', async () => {
    const flat = {
      type: 'object',
      properties: { a: { type: 'integer' }, b: { type: 'string' } },
    }
    const result = await jsonRepairResult('{"a": 1, "b":', flat)
    expect(result.value).toEqual({ a: 1 })
    expect(
      result.errors.some((e) => e.message.includes('expected string'))
    ).toBe(true)
  })

  it('reads valid JSON exactly like JSON.parse', async () => {
    const text = '{"a": 1, "b": 2}'
    expect(await jsonRepair(text)).toEqual(JSON.parse(text))
  })
})
