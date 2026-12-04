import { describe, expect, it } from 'vitest'

import {
  SchemaWalker,
  jsonRepairResult,
  renderValidatorErrors,
  validateValue,
} from '../src/index.js'

/**
 * The repair step is only half of a self-healing loop: the caller also needs to know what
 * still fails, in a form cheap enough to hand back to a small model.
 */
const contact = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'integer' },
    email: { type: 'string', pattern: '^[^@\\s]+@[^@\\s]+$' },
    status: { enum: ['pending', 'shipped'] },
    tags: { type: 'array', items: { type: 'string' } },
  },
  required: ['name', 'email'],
  additionalProperties: false,
}

describe('validation of a repaired value', () => {
  it('reports no errors for a value that fits', async () => {
    const r = await jsonRepairResult(
      '{ name: Noah, email: "noah@example.io", age: 30, status: Shipped, tags: [a, b] }',
      contact
    )
    expect(r.errors).toEqual([])
  })

  it('reports type, pattern and enum failures with a path', async () => {
    const r = await jsonRepairResult(
      '{ name: 12, email: "nope", age: "thirty", status: maybe }',
      contact
    )
    const paths = r.errors.map((e) => e.path.join('.'))
    expect(paths).toContain('email')
    expect(paths).toContain('status')
    expect(paths).toContain('age')
  })

  it('drops a key the Schema forbids instead of reporting it', async () => {
    // The name is quoted so the strict path claims it; an unquoted one would swallow
    // `bogus: 1` into its own value, which is the documented greedy-capture rule.
    const r = await jsonRepairResult('{ "name": "Noah", bogus: 1 }', contact)
    expect(r.value).toEqual({ name: 'Noah' })
    expect(r.errors.some((e) => e.message.includes('required'))).toBe(true)
    expect(r.discarded).toEqual(['bogus: 1'])
    expect(r.flags).toContain('undeclared-keys-dropped')
  })

  it('reports what the Schema forbids when the value did not come from the parser', async () => {
    const walker = await SchemaWalker.create(contact)
    expect(
      validateValue(
        { name: 'Noah', email: 'noah@example.io', bogus: 1 },
        walker
      )
    ).toEqual([
      { path: ['bogus'], message: 'property is not declared by the Schema' },
    ])
  })

  it('applies the additionalProperties default the walker was built with', async () => {
    const walker = await SchemaWalker.create(
      { type: 'object', properties: { name: { type: 'string' } } },
      { additionalProperties: false }
    )
    expect(validateValue({ name: 'Ada', nick: 'A' }, walker)).toEqual([
      { path: ['nick'], message: 'property is not declared by the Schema' },
    ])
  })

  it('validates an undeclared value against a Schema-shaped default', async () => {
    const walker = await SchemaWalker.create(
      { type: 'object', properties: { name: { type: 'string' } } },
      { additionalProperties: { type: 'number' } }
    )
    expect(validateValue({ name: 'Ada', score: 'x' }, walker)).toEqual([
      { path: ['score'], message: 'expected number, got string' },
    ])
  })

  it('renders errors in the compact form a small model can act on', async () => {
    const r = await jsonRepairResult(
      '{ "name": "Noah", age: "thirty", status: maybe }',
      contact
    )
    const text = renderValidatorErrors(r.errors, 6)
    expect(text).toMatch(/^- email: missing required property$/m)
    expect(text).toMatch(/^- status: /m)
  })

  it('checks a constant, a format and the numeric bounds', async () => {
    const r = await jsonRepairResult(
      '{ kind: cat, when: "October 8, 2025", age: 150 }',
      {
        type: 'object',
        properties: {
          kind: { const: 'dog' },
          when: { type: 'string', format: 'date' },
          age: { type: 'integer', maximum: 120 },
        },
      }
    )
    const messages = r.errors.map((e) => e.message)
    expect(messages).toContain('expected the constant "dog"')
    expect(messages).toContain('does not match format date')
    expect(messages).toContain('above maximum 120')
  })

  it('checks each keyword the validator claims', async () => {
    const schema = {
      type: 'object',
      properties: {
        s: { type: 'string', minLength: 3, maxLength: 4, pattern: '^x' },
        wide: { type: 'string', maxLength: 2 },
        n: { type: 'integer', minimum: 6, maximum: 9 },
        open: { type: 'integer', minimum: 6, exclusiveMinimum: true },
        high: { type: 'integer', maximum: 9, exclusiveMaximum: true },
        list: {
          type: 'array',
          minItems: 4,
          maxItems: 2,
          items: { type: 'string' },
        },
        when: { type: 'string', format: 'date' },
        kind: { const: 'fixed' },
      },
      additionalProperties: false,
    }
    const walker = await SchemaWalker.create(schema)
    const errors = validateValue(
      {
        s: 'ab',
        wide: 'abc',
        n: 5,
        open: 6,
        high: 9,
        list: [1, 2, 3],
        when: 'yesterday',
        kind: 'other',
        extra: 1,
      },
      walker
    )
    const messages = errors.map((e) => `${e.path}: ${e.message}`)
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/s: shorter than minLength 3/),
        expect.stringMatching(/s: does not match pattern/),
        expect.stringMatching(/wide: longer than maxLength 2/),
        expect.stringMatching(/high: must be below maximum 9/),
        expect.stringMatching(/n: below minimum 6/),
        expect.stringMatching(/open: must be above minimum 6/),
        expect.stringMatching(/list: fewer than minItems 4/),
        expect.stringMatching(/list: more than maxItems 2/),
        expect.stringMatching(/list.*expected string, got number/),
        expect.stringMatching(/when: does not match format date/),
        expect.stringMatching(/kind: .*const/),
        expect.stringMatching(/extra: property is not declared/),
      ])
    )
    // A keyword the value satisfies says nothing, and a `const` the value matches by content
    // (the repair may have coerced it) is not an error either.
    const strict = await SchemaWalker.create({
      type: 'object',
      properties: {
        s: { type: 'string', minLength: 3, maxLength: 4, pattern: '^x' },
        n: { type: 'integer', minimum: 6, maximum: 9 },
        open: { type: 'integer', minimum: 6, exclusiveMinimum: true },
        list: {
          type: 'array',
          minItems: 1,
          maxItems: 4,
          items: { type: 'string' },
        },
        when: { type: 'string', format: 'date' },
        kind: { const: 'fixed' },
      },
    })
    expect(
      validateValue(
        {
          s: 'xyz',
          wide: 'ab',
          n: 7,
          open: 7,
          high: 8,
          list: ['a', 'b'],
          when: '2020-01-02',
          kind: 'fixed',
        },
        strict
      )
    ).toEqual([])
    expect(
      validateValue(
        { v: 3 },
        await SchemaWalker.create({
          type: 'object',
          properties: { v: { const: 3 } },
        })
      )
    ).toEqual([])
  })

  it('caps the rendered list so a retry prompt stays short', async () => {
    const walker = await SchemaWalker.create({
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [`k${i}`, { type: 'integer' }])
      ),
    })
    const r = await jsonRepairResult(
      `{ ${Array.from({ length: 10 }, (_, i) => `k${i}: nope`).join(', ')} }`,
      walker
    )
    expect(r.errors).toHaveLength(10)
    expect(renderValidatorErrors(r.errors, 6).split('\n')).toHaveLength(6)
  })

  it('says nothing about a pattern it cannot compile, or a key it does not type', async () => {
    // A pattern the host engine cannot compile is not the document's fault: a repair loop
    // must not die on a typo in the caller's own Schema.
    const broken = await SchemaWalker.create({
      type: 'object',
      properties: { s: { type: 'string', pattern: '(' } },
    })
    expect(validateValue({ s: 'anything' }, broken)).toEqual([])
  })

  it('names the types a key is declared to hold', async () => {
    const walker = await SchemaWalker.create({
      type: 'object',
      properties: { a: { type: ['string', 'null'] }, b: { type: 'integer' } },
    })
    expect(walker.getExpectedTypes([], 'a')).toEqual(['string', 'null'])
    expect(walker.getExpectedTypes([], 'b')).toEqual(['integer'])
    expect(walker.getExpectedTypes([], 'zzz')).toEqual([])
    const untyped = await SchemaWalker.create({
      type: 'object',
      properties: { free: {} },
    })
    expect(untyped.getExpectedTypes([], 'free')).toEqual([])
  })
})
