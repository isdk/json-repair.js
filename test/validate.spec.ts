import { describe, expect, it } from 'vitest'

import {
  SchemaWalker,
  jsonRepairResult,
  renderValidatorErrors,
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

  it('reports missing required fields and undeclared keys', async () => {
    // The name is quoted so the strict path claims it; an unquoted one would swallow
    // `bogus: 1` into its own value, which is the documented greedy-capture rule.
    const r = await jsonRepairResult('{ "name": "Noah", bogus: 1 }', contact)
    expect(r.errors.some((e) => e.message.includes('required'))).toBe(true)
    expect(r.errors.some((e) => e.path.join('.') === 'bogus')).toBe(true)
  })

  it('renders errors in the compact form a small model can act on', async () => {
    const r = await jsonRepairResult('{ "name": "Noah", bogus: 1 }', contact)
    const text = renderValidatorErrors(r.errors, 6)
    expect(text).toMatch(/^- email: missing required property$/m)
    expect(text).toMatch(/^- bogus: /m)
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
})
