import { describe, it, expect } from 'vitest'
import { jsonRepair, RepairParser, SchemaWalker } from '../src/index.js'

describe('jsonRepair Reuse Logic', () => {
  it('should support reusing SchemaWalker instance', async () => {
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
      },
    }
    const walker = await SchemaWalker.create(schema)

    const start = Date.now()
    const result1 = await jsonRepair('{ name: John }', walker)
    const result2 = await jsonRepair('{ name: Alice }', walker)

    expect(result1.name).toBe('John')
    expect(result2.name).toBe('Alice')
  })

  it('a reused RepairParser reports only what the last parse did', async () => {
    const walker = await SchemaWalker.create(undefined)
    const parser = new RepairParser(walker, { comments: true })
    parser.parse('{"a": 1 // c\n}')
    expect([...parser.flags]).toEqual(['comment-skipped'])
    parser.parse('{"a": 1, "b')
    expect([...parser.flags]).toEqual(['dangling-dropped'])
    expect(parser.droppedText).toEqual(['"b'])
    expect(parser.remainder).toBe('')
    parser.parse('{"a": 1}')
    expect([...parser.flags]).toEqual([])
    expect(parser.remainder).toBe('')

    const partial = new RepairParser(walker, {})
    partial.parse('{"a": 1} tail')
    expect(partial.consumed).toBe('{"a": 1}'.length)
    // `remainder` is the raw text, spaces and all; it is `RepairResult.discarded` that trims.
    expect(partial.remainder).toBe(' tail')
  })
})
