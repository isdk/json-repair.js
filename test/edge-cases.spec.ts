import { describe, it, expect } from 'vitest'
import { jsonRepair } from '../src/index.js'

describe('jsonRepair Edge Cases', () => {
  const schema = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      tags: { type: 'array', items: { type: 'string' } },
    },
  }

  it('keeps a raw newline, an unescaped inner quote and an unknown escape inside strings', async () => {
    // The document writes a literal newline, an unescaped inner quote and an `\d` escape.
    // Escape decoding itself is specified in string-escapes.spec.ts.
    const input = '{ "name": "John\nDoe", "tags": ["a\"b", "c\\d"] }'
    const result = await jsonRepair(input, schema)
    expect(result).toEqual({
      name: 'John\nDoe',
      tags: ['a"b', 'cd'], // an unknown escape is unwrapped, so the backslash is gone
    })
  })

  it('should handle empty or whitespace input', async () => {
    const result = await jsonRepair('   ', schema)
    expect(result).toBeUndefined()
  })
})
