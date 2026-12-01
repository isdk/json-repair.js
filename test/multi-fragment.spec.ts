import { describe, expect, it } from 'vitest'

import {
  SchemaWalker,
  jsonRepair,
  jsonRepairResult,
  looksLikeSchemaEcho,
  scoreCandidate,
} from '../src/index.js'

/**
 * LLM output often contains more than one JSON fragment (a draft and a final answer, a
 * decoy, or several sibling records where a top-level array was expected). The Schema
 * decides most of those cases: which fragment satisfies it best is measurable, so it is
 * not a guess. Where the Schema cannot tell the fragments apart, the position rule is a
 * documented default, never a silent choice.
 */
const people = {
  type: 'array',
  items: {
    type: 'object',
    properties: { name: { type: 'string' }, age: { type: 'integer' } },
    required: ['name', 'age'],
  },
}

const flat = {
  type: 'object',
  properties: { a: { type: 'integer' }, b: { type: 'integer' } },
  required: ['a'],
  additionalProperties: false,
}

const contact = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    email: { type: 'string' },
    age: { type: 'integer' },
    phone: { type: ['string', 'null'] },
    city: { type: 'string' },
  },
  required: ['name', 'email', 'age', 'phone', 'city'],
}

describe('sibling records where the Schema expects an array', () => {
  it('keeps every sibling object instead of the first one', async () => {
    const result = await jsonRepairResult(
      '{"name": "Noah", "age": 30}\n{"name": "Ada", "age": 25}',
      people
    )
    expect(result.value).toEqual([
      { name: 'Noah', age: 30 },
      { name: 'Ada', age: 25 },
    ])
    expect(result.flags).toContain('sibling-objects-merged')
  })

  it('keeps sibling records written without braces', async () => {
    expect(
      await jsonRepair('name: Noah, age: 30\nname: Ada, age: 25', people)
    ).toEqual([
      { name: 'Noah', age: 30 },
      { name: 'Ada', age: 25 },
    ])
  })

  it('keeps sibling objects separated by a comma', async () => {
    expect(
      await jsonRepair('{"name": "Noah"}, {"name": "Ada"}', people)
    ).toEqual([{ name: 'Noah' }, { name: 'Ada' }])
  })

  it('merges a closed list and the record that follows it', async () => {
    const result = await jsonRepairResult(
      '[{"name": "Noah", "age": 30}] {"name": "Ada", "age": 25}',
      people
    )
    expect(result.value).toEqual([
      { name: 'Noah', age: 30 },
      { name: 'Ada', age: 25 },
    ])
    expect(result.flags).toContain('sibling-objects-merged')
  })

  it('flags a Schema the model echoed in perfectly valid JSON', async () => {
    const echo = '{"properties": {"a": {"type": "string"}}, "required": ["a"]}'
    const result = await jsonRepairResult(echo, {
      type: 'object',
      properties: { a: { type: 'string' } },
    })
    expect(result.value).toEqual(JSON.parse(echo))
    expect(result.flags).toEqual(['schema-echo-detected'])
  })

  it('reports the text a merged region left unread', async () => {
    const result = await jsonRepairResult(
      '{"name": "Noah"} {"name": "Ada"}',
      people,
      { wrapArrays: false }
    )
    // The region was joined as one document; unwrapped, the parser reads the first record and
    // stops - the rest is reported rather than lost.
    expect(result.value).toEqual({ name: 'Noah' })
    expect(result.flags).toContain('unparsed-tail')
    expect(result.discarded).toEqual(['{"name": "Ada"}'])
  })

  it('reads an echo from the text or from the value, and from neither by accident', async () => {
    expect(
      looksLikeSchemaEcho('{"properties": {"a": {}}, "required": ["a"]}')
    ).toBe(true)
    expect(looksLikeSchemaEcho({ properties: {}, required: [] })).toBe(true)
    // One keyword is a model's vocabulary, not an echo, and a list is a document.
    expect(
      looksLikeSchemaEcho('{ properties: { a: {} }, required: [a] }')
    ).toBe(true)
    expect(looksLikeSchemaEcho('{"properties": {"a": {}}}')).toBe(false)
    expect(looksLikeSchemaEcho({ items: ['a'] })).toBe(false)
    expect(looksLikeSchemaEcho(42)).toBe(false)
    expect(looksLikeSchemaEcho(null)).toBe(false)
  })

  it('counts a null the Schema allows as an answer, and a null it does not as none', async () => {
    const nullable = await SchemaWalker.create({
      type: 'object',
      properties: { a: { type: ['string', 'null'] } },
      required: ['a'],
    })
    expect(scoreCandidate({ a: null }, nullable).score.requiredCovered).toBe(1)
    const strict = await SchemaWalker.create({
      type: 'object',
      properties: { a: { type: 'string' } },
      required: ['a'],
    })
    expect(scoreCandidate({ a: null }, strict).score.requiredCovered).toBe(0)
  })

  it('joins neighbours separated by a comma as one list', async () => {
    const result = await jsonRepairResult(
      '{"name": "A"}, {"name": "B"}, {"name": "C"}',
      people
    )
    expect(result.value).toEqual([{ name: 'A' }, { name: 'B' }, { name: 'C' }])
    expect(result.flags).toContain('sibling-objects-merged')
    expect(result.discarded).toEqual([])
  })

  it('does not merge lists of scalars into one document', async () => {
    const numbers = { type: 'array', items: { type: 'number' } }
    const result = await jsonRepairResult('[1, 2][3, 4]', numbers)
    // Only records the Schema declares as items continue a list; two lists of numbers stay
    // two candidates, and the ranking decides - with the loser reported.
    expect(result.value).toEqual([3, 4])
    expect(result.discarded).toEqual(['[1, 2]'])
  })

  it('does not merge fragments that prose separates', async () => {
    const result = await jsonRepairResult(
      'Draft: {"name": "Noah", "age": 30}\nFinal answer:\n{"name": "Ada", "age": 25, "extra": 1}',
      people
    )
    expect(result.flags).not.toContain('sibling-objects-merged')
    // `extra` is kept: the items Schema does not forbid undeclared keys, and dropping model
    // content on a ranking signal is not our call (see RepairOptions.additionalProperties).
    expect(result.value).toEqual([{ name: 'Ada', age: 25, extra: 1 }])
  })
})

describe('choosing between fragments by how well they fit the Schema', () => {
  it('prefers the fragment that satisfies `required`', async () => {
    const result = await jsonRepairResult(
      'Answer: {"a": 1}\nAlternative: {"b": 2}',
      flat
    )
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).not.toContain('ambiguous-candidates')
  })

  it('prefers real values over empty placeholders on required fields', async () => {
    // A `type: string` field satisfied by "" is schema-valid but carries nothing; the
    // paper reports 30 of 105 valid Qwen2.5-0.5B outputs doing exactly this.
    const result = await jsonRepairResult(
      '{ name: "Noah", email: "noah@example.io", age: 30, phone: null, city: "Berlin" }\n' +
        '{ name: "", email: "", age: 60, phone: null, city: "" }',
      contact
    )
    expect(result.value).toEqual({
      name: 'Noah',
      email: 'noah@example.io',
      age: 30,
      phone: null,
      city: 'Berlin',
    })
    expect(result.flags).toContain('empty-required')
  })

  it('rejects a fragment that echoes the Schema itself', async () => {
    const result = await jsonRepairResult(
      '{ name: "Noah", email: "noah@example.io", age: 30, phone: null, city: "Berlin" }\n' +
        '{ name: "Noah", type: object, properties: { age: { type: integer } }, required: [name] }',
      contact
    )
    expect(result.value).toEqual({
      name: 'Noah',
      email: 'noah@example.io',
      age: 30,
      phone: null,
      city: 'Berlin',
    })
    expect(result.flags).toContain('schema-echo-detected')
  })

  it('drops the losing fragment but says so', async () => {
    const result = await jsonRepairResult('{"a": 1}{"b": 2}', flat)
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('extra-fragments-dropped')
    expect(result.discarded).toEqual(['{"b": 2}'])
  })
})

describe('when the Schema cannot tell two fragments apart', () => {
  it('takes the last one and flags the ambiguity', async () => {
    const result = await jsonRepairResult(
      '{"a": 1, "b": 2}\n{"a": 3, "b": 4}',
      flat
    )
    expect(result.value).toEqual({ a: 3, b: 4 })
    expect(result.flags).toContain('ambiguous-candidates')
  })

  it('treats an identical repeat as a duplicate, not an ambiguity', async () => {
    const result = await jsonRepairResult('{"a": 1}\n{"a": 1}', flat)
    expect(result.value).toEqual({ a: 1 })
    expect(result.flags).toContain('duplicate-candidates')
    expect(result.flags).not.toContain('ambiguous-candidates')
    // A repeat folded away is still text that went away: it has to be listed.
    expect(result.discarded).toEqual(['{"a": 1}'])
  })

  it('falls back to the last fragment when no Schema is given', async () => {
    expect(await jsonRepair('{"a": 1}\n{"a": 2}')).toEqual({ a: 2 })
  })

  it('onMultiple: first / last ignore the Schema fit', async () => {
    const input = 'Answer: {"a": 1}\nAlternative: {"b": 2}'
    expect(await jsonRepair(input, flat, { onMultiple: 'first' })).toEqual({
      a: 1,
    })
    const last = await jsonRepairResult(input, flat, { onMultiple: 'last' })
    expect(last.value).toEqual({ b: 2 })
    // The caller asked for position over Schema fit; say what that cost.
    expect(last.errors.some((e) => e.message.includes('required'))).toBe(true)
  })

  it('wrapArrays: false leaves the record unwrapped', async () => {
    const result = await jsonRepairResult('{ name: Noah, age: 30 }', people, {
      wrapArrays: false,
    })
    // Only the wrapping is promised here. Unwrapped, the record is not looked up against
    // `items`, so its keys lose their Schema guide - which is why wrapping is the default.
    expect(Array.isArray(result.value)).toBe(false)
    expect(
      result.errors.some((e) => e.message.includes('expected array'))
    ).toBe(true)
  })

  it('onMultiple: throw refuses to choose', async () => {
    await expect(
      jsonRepairResult('{"a": 1}\n{"a": 2}', flat, { onMultiple: 'throw' })
    ).rejects.toThrow(/2 JSON candidates/i)
  })

  it('reports every candidate with its score', async () => {
    const result = await jsonRepairResult(
      'Answer: {"a": 1}\nAlternative: {"b": 2}',
      flat
    )
    expect(result.candidates).toHaveLength(2)
    expect(result.candidates[0].score).toEqual({
      errors: 0,
      requiredCovered: 1,
      declaredCovered: 1,
      undeclaredKeys: 0,
      schemaEchoKeys: 0,
    })
    expect(result.candidates[1].score.errors).toBeGreaterThan(0)
  })
})
