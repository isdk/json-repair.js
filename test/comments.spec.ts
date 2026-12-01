import { describe, expect, it } from 'vitest'

import { jsonRepair, jsonRepairResult } from '../src/index.js'

/**
 * Strict JSON has no comments, so this is off by default: skipping a comment consumes
 * characters, and only the caller knows whether its models write them. When it is on, a
 * comment is recognised only where a member is expected - never inside a string and never
 * inside a bare token, which is what keeps `https://x` and `#123` intact.
 */
const commented = '{"t": "x", // note\n "y": 2}'

describe('comments where a member is expected', () => {
  it('are text by default, and land in the neighbouring value', async () => {
    expect(await jsonRepair(commented)).toEqual({ t: '"x", // note', y: 2 })
  })

  it('comments: true reads the line comment and keeps both fields clean', async () => {
    const result = await jsonRepairResult(commented, undefined, {
      comments: true,
    })
    expect(result.value).toEqual({ t: 'x', y: 2 })
    expect(result.flags).toContain('comment-skipped')
  })

  it('comments: false is the default', async () => {
    expect(await jsonRepair(commented, undefined, { comments: false })).toEqual(
      {
        t: '"x", // note',
        y: 2,
      }
    )
  })

  it('a style that was not asked for stays text', async () => {
    expect(
      await jsonRepair('{"a": 1, /* first */ "b": 2}', undefined, {
        comments: ['line'],
      })
    ).toEqual({ a: '1, /* first */', b: 2 })
    expect(
      await jsonRepair('{"a": 1, // first\n "b": 2}', undefined, {
        comments: ['block'],
      })
    ).toEqual({ a: '1, // first', b: 2 })
  })

  it('reads a block comment, and a line comment inside it', async () => {
    expect(
      await jsonRepair('{"a": 1, /* first\n second */ "b": 2}', undefined, {
        comments: ['block'],
      })
    ).toEqual({ a: 1, b: 2 })
  })

  it('leaves an unterminated block comment as text', async () => {
    expect(
      await jsonRepair('{"a": 1, /* first\n "b": 2}', undefined, {
        comments: ['block'],
      })
    ).toEqual({ a: '1, /* first', b: 2 })
  })

  it('reads a hash comment only when it is asked for', async () => {
    expect(
      await jsonRepair('{"a": 1, # first\n "b": 2}', undefined, {
        comments: ['hash'],
      })
    ).toEqual({ a: 1, b: 2 })
    expect(await jsonRepair('{"a": 1, # first\n "b": 2}', undefined)).toEqual({
      a: '1, # first',
      b: 2,
    })
  })

  it('reads a comment before the bracket that closes the object', async () => {
    expect(
      await jsonRepair('{"a": 1 // done\n}', undefined, { comments: true })
    ).toEqual({ a: 1 })
  })

  it('reads a comment at the start of an array and between its items', async () => {
    expect(
      await jsonRepair('[1, // one\n 2]', undefined, { comments: true })
    ).toEqual([1, 2])
    expect(
      await jsonRepair('[# one\n 1]', undefined, { comments: true })
    ).toEqual([1])
  })

  it('does not stop a brace-less record at a comment', async () => {
    const flat = {
      type: 'object',
      properties: { a: { type: 'integer' }, b: { type: 'integer' } },
    }
    expect(
      await jsonRepair('a: 1, // c\n b: 2', flat, { comments: true })
    ).toEqual({ a: 1, b: 2 })
  })

  it('never reads one where a value is expected, so it can land in the value', async () => {
    // The documented cost of the rule: after a `:` the text is the model's, comment-shaped or
    // not. A declared `type: 'number'` hides this by pulling the number out of the noise.
    const text = '{"note": // c\n text}'
    const result = await jsonRepairResult(
      text,
      {
        type: 'object',
        properties: { note: { type: 'string' } },
      },
      { comments: true }
    )
    expect(result.value).toEqual({ note: '// c\n text' })
    expect(
      await jsonRepair(
        '{"a": // c\n 1}',
        {
          type: 'object',
          properties: { a: { type: 'integer' } },
        },
        { comments: true }
      )
    ).toEqual({ a: 1 })
  })

  it('comments: [] reads none, like false', async () => {
    expect(await jsonRepair(commented, undefined, { comments: [] })).toEqual({
      t: '"x", // note',
      y: 2,
    })
  })

  it('reads a comment inside a fenced block', async () => {
    const schema = { type: 'object', properties: { a: { type: 'integer' } } }
    const result = await jsonRepairResult(
      '```json\n{"a": 1 // c\n}\n```',
      schema,
      { comments: true }
    )
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('markdown-fence')
    expect(result.flags).toContain('comment-skipped')
  })

  it('never reads one inside a string', async () => {
    expect(
      await jsonRepair('{"code": "// not a comment", "b": 2}', undefined, {
        comments: true,
      })
    ).toEqual({ code: '// not a comment', b: 2 })
    expect(
      await jsonRepair('{"note": "/* still text */", "b": 2}', undefined, {
        comments: true,
      })
    ).toEqual({ note: '/* still text */', b: 2 })
  })

  it('never reads one inside a bare token, at any setting', async () => {
    expect(
      await jsonRepair('{ url: https://x.com/a, b: 2 }', undefined, {
        comments: true,
      })
    ).toEqual({ url: 'https://x.com/a', b: 2 })
    expect(
      await jsonRepair('{ path: C:\\tmp, b: 2 }', undefined, {
        comments: true,
      })
    ).toEqual({ path: 'C:\\tmp', b: 2 })
  })

  it('never reads one where a value is expected: `#123` is an issue number', async () => {
    expect(
      await jsonRepair('{ issue: #123, b: 2 }', undefined, {
        comments: true,
      })
    ).toEqual({ issue: '#123', b: 2 })
    expect(
      await jsonRepair('{ color: "#ff0000", b: 2 }', undefined, {
        comments: true,
      })
    ).toEqual({ color: '#ff0000', b: 2 })
  })

  it('reads valid JSON exactly like JSON.parse', async () => {
    const text = '{"a": 1, "b": "/* x */ // y"}'
    expect(await jsonRepair(text, undefined, { comments: true })).toEqual(
      JSON.parse(text)
    )
  })
})
