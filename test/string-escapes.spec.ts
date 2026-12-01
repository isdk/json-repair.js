import { describe, it, expect } from 'vitest'
import { jsonRepair } from '../src/index.js'

/**
 * A broken document must never invent or lose characters in the escape part of a string.
 *
 * Two distinct concerns are kept apart on purpose:
 * - decoding what the document wrote (this file);
 * - normalizing text (NBSP, zero-width, control characters) - the library does not do that,
 *   it would silently rewrite the model's content.
 */
describe('jsonRepair string escape decoding', () => {
  it('decodes every single escape character exactly like JSON.parse', async () => {
    const input = String.raw`{
  "quote": "say \"hi\"",
  "backslash": "C:\\Users",
  "slash": "a\/b",
  "backspace": "x\bx",
  "formfeed": "x\fx",
  "newline": "line1\nline2",
  "carriage": "x\rx",
  "tab": "x\tx"
}`

    const result = await jsonRepair(input)
    expect(result).toEqual(JSON.parse(input))
  })

  it('decodes unicode escapes, including astral surrogate pairs', async () => {
    const input = String.raw`{ "acc": "café", "euro": "€", "emoji": "😀", "nbsp": "a\u00a0b" }`
    expect(await jsonRepair(input)).toEqual(JSON.parse(input))
  })

  it('keeps an unpaired surrogate exactly where JSON.parse puts it', async () => {
    const input = String.raw`{ "lone": "\ud800x" }`
    const result = await jsonRepair(input)
    expect(result.lone).toBe(JSON.parse(input).lone)
  })

  it('decodes escapes in property keys too', async () => {
    const input = String.raw`{ "line1\nline2": 1, "say \"hi\"": 2 }`
    expect(await jsonRepair(input)).toEqual(JSON.parse(input))
  })

  it('round-trips valid JSON byte for byte on a mixed corpus', async () => {
    const corpus = [
      '{"a":"x\\ny"}',
      '{"a":"\\u00e9"}',
      '{"a":"tab\\there"}',
      '{"a":"quote\\"inside"}',
      '{"a":"back\\\\slash"}',
      '{"a":"a\\/b\\/c"}',
      '{"a":"😀"}',
      '{"a":""}',
      '[{"k":"1\\n2"},[{"k":"\\t"}]]',
      String.raw`{ "nested": { "text": "a\nb\tc\ud83d\ude00" }, "list": ["x\r", "\/"] }`,
    ]
    for (const input of corpus) {
      expect(await jsonRepair(input)).toEqual(JSON.parse(input))
    }
  })

  it('decodes a hex escape the model wrote instead of inventing letters', async () => {
    // `\xNN` is not JSON, but a model echoing an escaped byte means the character it names.
    // Decoding it is faithful; the previous behaviour dropped the backslash and left the
    // letters of the escape behind ("a\xa0b" became "axa0b").
    expect((await jsonRepair(String.raw`{ "note": "a\xa0b" }`)).note).toBe(
      'a\xa0b'
    )
    expect((await jsonRepair(String.raw`{ "note": "\u0041\x41" }`)).note).toBe(
      'AA'
    )
  })

  it('unwraps an escape of an ordinary character instead of dropping it', async () => {
    // LLMs escape characters that need no escaping (markdown/LaTeX habit): "\$10" means "$10".
    expect((await jsonRepair(String.raw`{ "price": "\$10.00" }`)).price).toBe(
      '$10.00'
    )
    expect((await jsonRepair(String.raw`{ "note": "a\qb" }`)).note).toBe('aqb')
  })

  it('falls back to the ordinary character when a hex escape is incomplete', async () => {
    expect(
      (await jsonRepair(String.raw`{ "note": "\xg and \uZZ" }`)).note
    ).toBe('xg and uZZ')
  })

  it('leaves a raw control character inside a quoted string untouched', async () => {
    // JSON.parse rejects this document, so there is no reference behaviour to match;
    // the point is that we do not fabricate an escape and do not cut the value either.
    const result = await jsonRepair('{ "note": "line1\nline2" }')
    expect(result.note).toBe('line1\nline2')
  })

  it('does not rewrite characters the document wrote literally', async () => {
    // Normalizing NBSP / zero-width / smart quotes would be a data change, not a repair.
    // The document here contains U+00A0 and U+200B as they were written.
    const result = await jsonRepair('{ "note": "a\u00a0b\u200bc" }')
    expect(result.note).toBe('a\u00a0b\u200bc')
  })
})
