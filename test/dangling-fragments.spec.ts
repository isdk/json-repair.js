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
