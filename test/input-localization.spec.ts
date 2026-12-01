import { describe, expect, it } from 'vitest'

import { jsonRepair, jsonRepairResult } from '../src/index.js'

/**
 * LLM output is text, not a document: it wraps the JSON in Markdown fences and dresses it
 * in prose. Locating the JSON inside that text is the parser's job because the decision
 * needs quote-aware, escape-aware, bracket-balanced scanning - which callers do not have.
 *
 * Reference: 'Self-Healing JSON Generation in Small Language Models'
 * (doi:10.21203/rs.3.rs-11641294/v1) reports 96.7% of Qwen2.5-0.5B answers wrapped in
 * ```json fences; stripping the wrapper was the single largest validity gain measured.
 */
const flat = {
  type: 'object',
  properties: {
    a: { type: 'integer' },
    code: { type: 'string' },
  },
}

describe('locating the JSON inside LLM output text', () => {
  it('repairs a Markdown-fenced object', async () => {
    const result = await jsonRepairResult('```json\n{"a": 1}\n```', flat)
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('markdown-fence')
  })

  it('repairs a bare fence without a language tag', async () => {
    expect(await jsonRepair('```\n{"a": 1}\n```', flat)).toEqual({ a: 1 })
  })

  it('skips prose on both sides of the object', async () => {
    const result = await jsonRepairResult(
      'Sure! Here is the JSON:\n{"a": 1}\nHope this helps!',
      flat
    )
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('prose-prefix')
    expect(result.flags).toContain('trailing-chatter')
    expect(result.discarded.join(' ')).toContain('Hope this helps!')
  })

  it('handles a bare label before the object', async () => {
    expect(await jsonRepair('JSON:\n{"a": 1}', flat)).toEqual({ a: 1 })
  })

  it('repairs a fenced array', async () => {
    expect(
      await jsonRepair('```json\n[1, 2]\n```', {
        type: 'array',
        items: { type: 'integer' },
      })
    ).toEqual([1, 2])
  })

  it('finds the object after prose when the record has no braces at all', async () => {
    expect(await jsonRepair('Here you go:\na: 1', flat)).toEqual({ a: 1 })
  })

  it('finds a brace-less list after prose when the Schema declares its items', async () => {
    const people = {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, age: { type: 'integer' } },
        required: ['name', 'age'],
      },
    }
    const result = await jsonRepairResult(
      'Here you go:\nname: Noah, age: 30',
      people
    )
    expect(result.value).toEqual([{ name: 'Noah', age: 30 }])
    expect(result.errors).toEqual([])
    expect(result.flags).toContain('implicit-structure')
  })

  it('ignores chatter that follows a complete value', async () => {
    expect(
      await jsonRepair(
        '{"a": 1}\n\nNote: I could not find a phone number.',
        flat
      )
    ).toEqual({ a: 1 })
  })
})

describe('localization never destroys content', () => {
  it('leaves a fence that lives inside a string value alone', async () => {
    const result = await jsonRepair('{"code": "```json\\n{}\\n```"}', flat)
    expect(result).toEqual({ code: '```json\n{}\n```' })
  })

  it('keeps JSON.parse parity for valid JSON and reports no flags', async () => {
    const input =
      '{"a": 1, "nested": {"x": [1, 2, {"y": "z"}]}, "s": "he said \\"hi\\""}'
    const result = await jsonRepairResult(input)
    expect(result.value).toEqual(JSON.parse(input))
    expect(result.flags).toEqual([])
    expect(result.discarded).toEqual([])
  })

  it('still coerces on the strict path when a Schema declares a type', async () => {
    expect(
      await jsonRepair('{"a": "42"}', {
        type: 'object',
        properties: { a: { type: 'integer' } },
      })
    ).toEqual({ a: 42 })
  })

  it('needs the Schema to read a document written without its braces', async () => {
    // Without declared keys nothing says that `a:` is a key rather than prose. The value is
    // not invented and the text is not lost - it is reported as discarded - but the caller
    // gets no fields out of it.
    const result = await jsonRepairResult('a: 1 junk')
    expect(result.value).toBe('')
    expect(result.flags).toEqual(['trailing-chatter'])
    expect(result.discarded).toEqual(['a: 1 junk'])
  })

  it('does not treat prose that only looks like a key as structure', async () => {
    // `Hope this helps!` has no colon, but `Note:` in the middle of prose does: the object
    // must still be located, and the prose must not become a property.
    expect(await jsonRepair('Note: here it is\n{"a": 1}', flat)).toEqual({
      a: 1,
    })
  })
})

describe('edge cases of locating', () => {
  const people = {
    type: 'array',
    items: {
      type: 'object',
      properties: { name: { type: 'string' }, age: { type: 'integer' } },
      required: ['name'],
    },
  }

  it('names a fence the model never closed', async () => {
    const result = await jsonRepairResult('```json\n{"a": 1}', flat)
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('markdown-fence')
    expect(result.discarded).toEqual(['```json'])
  })

  it('wraps a record when the Schema allows an array as one of its types', async () => {
    const people = {
      type: ['array', 'object'],
      items: {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      },
    }
    const result = await jsonRepairResult('{"name": "A"} {"name": "B"}', people)
    expect(result.value).toEqual([{ name: 'A' }, { name: 'B' }])
    expect(result.flags).toContain('sibling-objects-merged')
  })

  it('puts a single value inside the list the Schema expects', async () => {
    const result = await jsonRepairResult('"hi"', {
      type: 'array',
      items: { type: 'string' },
    })
    expect(result.value).toEqual(['hi'])
  })

  it('says when a fragment was cut off', async () => {
    const result = await jsonRepairResult(
      '[{"name": "Noah"}, {"name": "Ada", "age"',
      people
    )
    expect(result.flags).toContain('truncated-candidate')
    expect(result.value[0]).toEqual({ name: 'Noah' })
  })

  it('returns the text unchanged when it holds no JSON at all', async () => {
    const result = await jsonRepairResult('I cannot answer that.', flat)
    expect(result.value).toBe('I cannot answer that.')
    expect(result.candidates).toEqual([])
    expect(result.flags).toEqual([])
    expect(result.errors[0].path).toEqual([])
  })

  it('onDiscard: ignore hides the text but keeps the flags', async () => {
    const result = await jsonRepairResult(
      'Here you go: {"a": 1} and that is all',
      flat,
      { onDiscard: 'ignore' }
    )
    expect(result.discarded).toEqual([])
    expect(result.flags).toContain('prose-prefix')
    expect(result.flags).toContain('trailing-chatter')
  })

  it('continues a declared list after its bracket closed', async () => {
    const papers = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        authors: {
          type: 'array',
          items: {
            type: 'object',
            properties: { first: { type: 'string' }, last: { type: 'string' } },
            required: ['first', 'last'],
          },
        },
      },
    }
    expect(
      await jsonRepair(
        'title: CVPR\nauthors: [{"first": "Noah", "last": "Rahimi"}] {"first": "Ada", "last": "L"}',
        papers
      )
    ).toEqual({
      title: 'CVPR',
      authors: [
        { first: 'Noah', last: 'Rahimi' },
        { first: 'Ada', last: 'L' },
      ],
    })
  })

  it('keeps the next property of the enclosing object out of the list', async () => {
    const papers = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        authors: {
          type: 'array',
          items: {
            type: 'object',
            properties: { first: { type: 'string' }, last: { type: 'string' } },
          },
        },
      },
    }
    expect(
      await jsonRepair(
        '{"authors": [{"first": "Noah", "last": "R"}] "title": "CVPR"}',
        papers
      )
    ).toEqual({ authors: [{ first: 'Noah', last: 'R' }], title: 'CVPR' })
  })

  it('lets the parser itself swallow a dangling tail inside a brace-less record', async () => {
    // The tail is inside the record region, so this is the repairer dropping a dangling
    // fragment (what a repairer is for), not the locator discarding text.
    expect(await jsonRepair('name: Noah, age: 30\nThe end.', people)).toEqual([
      { name: 'Noah', age: 30 },
    ])
  })

  it('locate: false leaves the prose as the value', async () => {
    expect(await jsonRepair('Sure! {"a": 1}', flat, { locate: false })).toBe(
      'Sure! {"a": 1}'
    )
  })
})

describe('opting out and auditing', () => {
  it('locate: false restores the old behaviour', async () => {
    expect(
      await jsonRepair('```json\n{"a": 1}\n```', flat, { locate: false })
    ).toBe('```json\n{"a": 1}\n```')
  })

  it('onDiscard: throw refuses to drop text silently', async () => {
    await expect(
      jsonRepairResult('Here you go: {"a": 1} and that is all', flat, {
        onDiscard: 'throw',
      })
    ).rejects.toThrow(/discarded/i)
  })

  it('reports what was discarded', async () => {
    const result = await jsonRepairResult(
      'Here you go: {"a": 1} and that is all',
      flat
    )
    expect(result.value).toEqual({ a: 1 })
    expect(result.discarded).toHaveLength(2)
    expect(result.discarded[0]).toContain('Here you go:')
    expect(result.discarded[1]).toContain('and that is all')
  })
})
