import { describe, it, expect } from 'vitest'
import { jsonRepair, jsonRepairResult } from '../src/index.js'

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
    // letters of the escape behind ("a\xa0b" became "axa0b"). It is still not JSON, so it is
    // reported.
    const result = await jsonRepairResult(String.raw`{ "note": "a\xa0b" }`)
    expect(result.value.note).toBe('a\xa0b')
    expect(result.flags).toContain('invalid-escape')
    expect((await jsonRepair(String.raw`{ "note": "\u0041\x41" }`)).note).toBe(
      'AA'
    )
  })

  it('unwraps an escape of an ordinary character instead of dropping it', async () => {
    // LLMs escape characters that need no escaping (markdown/LaTeX habit): "\$10" means "$10".
    // The unwrap changes what the document wrote, so it never happens without a flag.
    const price = await jsonRepairResult(String.raw`{ "price": "\$10.00" }`)
    expect(price.value.price).toBe('$10.00')
    expect(price.flags).toContain('invalid-escape')

    const note = await jsonRepairResult(String.raw`{ "note": "a\qb" }`)
    expect(note.value.note).toBe('aqb')
    expect(note.flags).toContain('invalid-escape')
  })

  it('leaves an incomplete hex escape exactly as the document wrote it', async () => {
    // `readHex` consumes its digits only when they are all there, so nothing was decoded here;
    // dropping the backslash of a sequence that was never decoded would lose a character for no
    // reading at all.
    const result = await jsonRepairResult(
      String.raw`{ "note": "\xg and \uZZ" }`
    )
    expect(result.value.note).toBe(String.raw`\xg and \uZZ`)
    expect(result.flags).toContain('invalid-escape')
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

/**
 * How far the parser trusts the backslashes it meets - `RepairOptions.escapes`.
 *
 * The three settings differ only in what a backslash means; it stays structural in all of
 * them, so a value is never cut where the model escaped something. Documents that carry
 * escapes of their own accord (`"a\nb"` meaning a newline) are read the same way by every
 * setting except `'raw'`, which is exactly what a caller with Windows paths, LaTeX or regular
 * expressions in its values asked for.
 */
describe('jsonRepair escape modes', () => {
  it('reads a Windows path the default way: backslashes gone, and reported', async () => {
    // The model wrote one backslash where JSON needs two - the single most common source of a
    // backslash in LLM output. This is the decision the mode below exists to change, so it is
    // pinned here rather than left to the syntax cases above.
    const result = await jsonRepairResult(String.raw`{ "path": "C:\Users\me" }`)
    expect(result.value.path).toBe('C:Usersme')
    expect(result.flags).toContain('invalid-escape')
  })

  it('reads a LaTeX command as the control character its first letters spell', async () => {
    // `\f` is a valid JSON escape, so nothing here is invalid and no flag can warn about it:
    // `escapes: 'raw'` is the only setting that keeps a LaTeX command intact.
    const result = await jsonRepairResult(String.raw`{ "tex": "\frac{a}{b}" }`)
    expect(result.value.tex).toBe('\u000Crac{a}{b}')
    expect(result.flags).toEqual([])
  })

  it("keeps an escape strict JSON does not define under escapes: 'json'", async () => {
    const options = { escapes: 'json' } as const

    const path = await jsonRepairResult(
      String.raw`{ "path": "C:\Users\me" }`,
      undefined,
      options
    )
    expect(path.value.path).toBe(String.raw`C:\Users\me`)
    expect(path.flags).toContain('invalid-escape')

    // JSON's own escapes still decode, so a newline the document meant stays a newline.
    expect(
      (await jsonRepairResult(String.raw`{ "s": "a\nb", }`, undefined, options))
        .value.s
    ).toBe('a\nb')

    // `\xNN` is JSON5 rather than JSON, so this setting leaves it alone.
    const hex = await jsonRepairResult(
      String.raw`{ "s": "\x41" }`,
      undefined,
      options
    )
    expect(hex.value.s).toBe(String.raw`\x41`)
    expect(hex.flags).toContain('invalid-escape')
  })

  it("decodes no escape at all under escapes: 'raw'", async () => {
    const options = { escapes: 'raw' } as const
    const result = await jsonRepairResult(
      String.raw`{ "tex": "\frac{a}{b}", "path": "C:\temp\build", "re": "\d+" }`,
      undefined,
      options
    )
    expect(result.value).toEqual({
      tex: String.raw`\frac{a}{b}`,
      path: String.raw`C:\temp\build`,
      re: String.raw`\d+`,
    })

    // A backslash is still structural: the escaped quote does not end the value.
    const quoted = await jsonRepairResult(
      String.raw`{ "a": "x\"y", }`,
      undefined,
      options
    )
    expect(quoted.value.a).toBe('x\\"y')
  })

  it('reports an escape strict JSON rejects under every mode', async () => {
    // The flag is about the document, not about what the mode chose to do with it.
    for (const escapes of ['json5', 'json', 'raw'] as const) {
      const result = await jsonRepairResult(
        String.raw`{ "re": "\d+" }`,
        undefined,
        { escapes }
      )
      expect(result.flags, escapes).toContain('invalid-escape')
    }
    // An escape JSON defines is not a finding, in any mode.
    const clean = await jsonRepairResult(
      String.raw`{ "s": "a\nb", }`,
      undefined,
      {
        escapes: 'raw',
      }
    )
    expect(clean.value.s).toBe(String.raw`a\nb`)
    expect(clean.flags).not.toContain('invalid-escape')
  })

  it('reads escapes the JSON5 way whatever the Schema asks for', async () => {
    // The mode is a reading rule, not a coercion rule: a declared type does not change it.
    const schema = {
      type: 'object',
      properties: { path: { type: 'string' } },
    }
    const result = await jsonRepairResult(
      String.raw`{ "path": "C:\Users\me", }`,
      schema,
      { escapes: 'json' }
    )
    expect(result.value.path).toBe(String.raw`C:\Users\me`)
    expect(result.errors).toEqual([])
  })
})
