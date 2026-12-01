import { describe, expect, it } from 'vitest'

import { jsonRepair } from '../src/index.js'

/**
 * With no property names to go on, the parser ends an unquoted value at the first token that
 * looks like a key. A URL scheme and a Windows path both look like one - `https:` - and the
 * value then splits in half. A colon followed by `/` or `\` is a path, not a key.
 */
describe('a value that looks like a key', () => {
  it('keeps a URL whole', async () => {
    expect(await jsonRepair('{ url: https://x.com/a, b: 2 }')).toEqual({
      url: 'https://x.com/a',
      b: 2,
    })
  })

  it('keeps a URL inside a longer sentence whole', async () => {
    expect(await jsonRepair('{ note: see file://docs/readme, b: 2 }')).toEqual({
      note: 'see file://docs/readme',
      b: 2,
    })
  })

  it('keeps a Windows path whole', async () => {
    expect(await jsonRepair('{ path: C:\\tmp\\x, b: 2 }')).toEqual({
      path: 'C:\\tmp\\x',
      b: 2,
    })
  })

  it('keeps a protocol-relative URL whole', async () => {
    expect(await jsonRepair('{ href: //cdn.example.com/a.js }')).toEqual({
      href: '//cdn.example.com/a.js',
    })
  })

  it('still ends a value at a real key', async () => {
    expect(await jsonRepair('{ a: one, b: two }')).toEqual({
      a: 'one',
      b: 'two',
    })
    expect(await jsonRepair('{ a: http\n b: two }')).toEqual({
      a: 'http',
      b: 'two',
    })
  })

  it('still reads a quoted key that contains a colon', async () => {
    const text = '{"a: b": 1, "c": 2}'
    expect(await jsonRepair(text)).toEqual(JSON.parse(text))
  })
})
