import { describe, it, expect } from 'vitest'
import { jsonRepairResult } from '../src/index.js'
import type { EmptyMember, JSONPath } from '../src/index.js'

/**
 * Which members the repair settled (issue #6).
 *
 * `empty-value-created` / `empty-value-dropped` say *that* members were settled; the list says
 * *which*. That difference is not a nicety: a switch set for the whole document cannot answer a
 * question asked per member, so a caller that owns a richer policy - the shape the declared type
 * implies, one shape per field - has to settle it itself, and can only do that on paths it is
 * given. This is the same shape the library reports everything else on: `errors` carry a `path`,
 * `discarded` carries the text, `candidates` carry offsets.
 *
 * The contract the list keeps, and which the tests below pin:
 *
 * - It describes the **parse**, not the policy: the members are named whichever way
 *   {@link RepairOptions.emptyValue} settled them, and a member `'drop'` removed is still named.
 * - Positions are the ones the parse wrote, so a dropped list element is reported at the index it
 *   held before anything shifted - which is what lets a caller replay the same back-to-front walk.
 * - The key is the name in the answer, which under `keyMatching` is the Schema's canonical
 *   spelling, not what the model typed. A path in the list therefore resolves in `value`.
 * - Only the fragment that won is listed; a losing fragment's members are not in the answer.
 *
 * What the library deliberately does not do is decide the per-member shape. `boolean` with
 * nothing after it is `false` to one consumer and no member at all to another; that argument is
 * the caller's, and it is held with the Schema.
 */

const flat = {
  type: 'object',
  properties: {
    Country: { type: 'string' },
    V: { type: 'string' },
  },
}

const nested = {
  type: 'object',
  properties: {
    inner: {
      type: 'object',
      properties: { a: { type: 'string' }, V: { type: 'string' } },
    },
  },
}

const numbers = { type: 'array', items: { type: 'number' } }

const listHolder = {
  type: 'object',
  properties: { L: { type: 'array', items: { type: 'number' } } },
}

const recordsUnderArrayRoot = {
  type: 'array',
  items: {
    type: 'object',
    properties: { a: { type: 'string' }, V: { type: 'string' } },
  },
}

describe('the members the repair settled', () => {
  it('names the member, where it lives, and whether a value was written into it', async () => {
    const result = await jsonRepairResult('{ Country: France, V: }', flat)
    expect(result.emptyMembers).toEqual([{ path: [], key: 'V', created: true }])
  })

  it('names none when every member carried a value, valid JSON included', async () => {
    expect(
      (await jsonRepairResult('{ "Country": "France" }', flat)).emptyMembers
    ).toEqual([])
    expect(
      (await jsonRepairResult('{ "Country": "France", "V": "" }', flat))
        .emptyMembers
    ).toEqual([])
  })

  it('says when the text ran out behind the key instead of writing a value', async () => {
    const result = await jsonRepairResult('{ "V":', flat)
    expect(result.emptyMembers).toEqual([
      { path: [], key: 'V', created: false },
    ])
    // `created: false` is the difference between `V:` closed by a brace and `V:` with no text
    // left: the key is there, and there is nothing behind it.
    expect(Object.keys(result.value)).toEqual(['V'])
    expect(result.value.V).toBeUndefined()
  })

  it('gives the path of the object holding the member, not of the member', async () => {
    const result = await jsonRepairResult('{ inner: { a: x, V: } }', nested)
    expect(result.emptyMembers).toEqual([
      { path: ['inner'], key: 'V', created: true },
    ])
  })

  it('names an empty list element by the index it holds', async () => {
    const atRoot = await jsonRepairResult('[1,,3]', numbers)
    expect(atRoot.emptyMembers).toEqual([{ path: [], key: 1, created: true }])

    const underAKey = await jsonRepairResult('{ L: [1,,3] }', listHolder)
    expect(underAKey.emptyMembers).toEqual([
      { path: ['L'], key: 1, created: true },
    ])
  })

  it('names the members whichever way the switch settled them', async () => {
    const dropped = await jsonRepairResult('{ Country: France, V: }', flat, {
      emptyValue: 'drop',
    })
    expect(dropped.value).toStrictEqual({ Country: 'France' })
    expect(dropped.flags).toContain('empty-value-dropped')
    expect(dropped.emptyMembers).toEqual([
      { path: [], key: 'V', created: true },
    ])

    const nulled = await jsonRepairResult('{ Country: France, V: }', flat, {
      emptyValue: 'null',
    })
    expect(nulled.value).toStrictEqual({ Country: 'France', V: null })
    expect(nulled.emptyMembers).toEqual([{ path: [], key: 'V', created: true }])
  })

  it('reports a dropped list element at the index it held before anything shifted', async () => {
    // The list describes the parse, so the indices are the ones the parse wrote and a caller
    // replaying them walks back to front, as the library does.
    const result = await jsonRepairResult('[1,,3]', numbers, {
      emptyValue: 'drop',
    })
    expect(result.value).toStrictEqual([1, 3])
    expect(result.emptyMembers).toEqual([{ path: [], key: 1, created: true }])
  })

  it('names the Schema spelling of a key `keyMatching` matched, not what the model typed', async () => {
    const result = await jsonRepairResult('{ country: France, v: }', flat, {
      keyMatching: { forms: ['case'] },
    })
    expect(result.value).toStrictEqual({ Country: 'France', V: '' })
    expect(result.emptyMembers).toEqual([{ path: [], key: 'V', created: true }])
  })

  it('lists one entry per member, in the order they were read', async () => {
    const result = await jsonRepairResult(
      '{ Country: France, V: , inner: { a: x, V: } }',
      {
        type: 'object',
        properties: {
          Country: { type: 'string' },
          V: { type: 'string' },
          inner: nested.properties.inner,
        },
      }
    )
    expect(result.emptyMembers).toEqual([
      { path: [], key: 'V', created: true },
      { path: ['inner'], key: 'V', created: true },
    ])
  })

  it('lists only the fragment that won, not the ones it gave up on', async () => {
    const result = await jsonRepairResult(
      '{ Country: First, V: }\n{ Country: Second, V: }',
      flat,
      { onMultiple: 'first' }
    )
    expect(result.value).toStrictEqual({ Country: 'First', V: '' })
    expect(result.flags).toContain('extra-fragments-dropped')
    expect(result.emptyMembers).toEqual([{ path: [], key: 'V', created: true }])
  })

  it('moves the path down when a record is wrapped in the list the Schema declared', async () => {
    const result = await jsonRepairResult('{ a: x, V: }', recordsUnderArrayRoot)
    expect(result.value).toStrictEqual([{ a: 'x', V: '' }])
    expect(result.emptyMembers).toEqual([
      { path: [0], key: 'V', created: true },
    ])
  })

  it('reports them on text with no fragment to locate either', async () => {
    const result = await jsonRepairResult('Country: France\nV:', flat)
    expect(result.flags).toContain('implicit-structure')
    expect(result.emptyMembers).toEqual([
      { path: [], key: 'V', created: false },
    ])
  })

  it("names the winner's members while every fragment stays in `candidates`", async () => {
    // `candidates` lists all of them; the members belong to the one that won. Only the winner's
    // list matches `value`, and that is the whole point of the field.
    const result = await jsonRepairResult(
      '{ Country: First, V: }\n{ Country: Second, V: }',
      flat
    )
    expect(result.candidates.length).toBe(2)
    expect(result.emptyMembers).toEqual([{ path: [], key: 'V', created: true }])
  })

  it('gives paths that resolve in the answer it returns', async () => {
    // Under `keep` and `null` every entry is an own member of `value`: the path is the one the
    // answer was built with, which is what makes the list usable at all.
    for (const emptyValue of ['keep', 'null'] as const) {
      const result = await jsonRepairResult(
        '{ inner: { a: x, V: }, L: [1,,3] }',
        {
          type: 'object',
          properties: {
            inner: nested.properties.inner,
            L: { type: 'array', items: { type: 'number' } },
          },
        },
        { emptyValue }
      )
      expect(result.emptyMembers.length).toBe(2)
      for (const member of result.emptyMembers) {
        const holder = member.path.reduce<any>(
          (node, segment) =>
            node !== null && typeof node === 'object'
              ? node[segment]
              : undefined,
          result.value
        )
        expect(holder).toBeTypeOf('object')
        expect(Object.hasOwn(holder, member.key)).toBe(true)
      }
    }
  })
})

describe('a caller that owns the Schema settles the shape itself', () => {
  /** The declared types at one path, read the way a caller reads its own Schema. */
  function declaredTypes(root: any, path: JSONPath): string[] {
    let node = root
    for (const segment of path) {
      if (!node) return []
      node =
        typeof segment === 'number' ? node.items : node.properties?.[segment]
    }
    const type = node?.type
    if (Array.isArray(type)) return type
    return typeof type === 'string' ? [type] : []
  }

  /**
   * The per-member policy this library does not have: the empty shape the declared type
   * implies, and no member at all for a type with no empty shape.
   */
  function settleByDeclaredType(
    value: any,
    members: readonly EmptyMember[],
    root: any
  ): void {
    for (const member of [...members].reverse()) {
      const holder = member.path.reduce<any>(
        (node, segment) =>
          node !== null && typeof node === 'object' ? node[segment] : undefined,
        value
      )
      if (holder === null || typeof holder !== 'object') continue
      if (Array.isArray(holder) && typeof member.key === 'number')
        holder.splice(member.key, 1)
      else delete holder[member.key]

      const types = declaredTypes(root, [...member.path, member.key])
      if (types.includes('string')) holder[member.key] = ''
      else if (types.includes('array')) holder[member.key] = []
      else if (types.includes('object')) holder[member.key] = {}
    }
  }

  const typed = {
    type: 'object',
    properties: {
      S: { type: 'string' },
      L: { type: 'array', items: { type: 'string' } },
      O: { type: 'object', properties: { X: { type: 'string' } } },
      Flag: { type: 'boolean' },
    },
  }

  it('turns one document-wide setting into the answer the declared types imply', async () => {
    // This is the whole reason for the field. `emptyValue` is one switch for the whole
    // document, so the per-type answer has to be settled after the repair returns - and it can
    // only be settled at all when the repair says which members it left empty.
    const result = await jsonRepairResult('{ S:, L:, O:, Flag: }', typed, {
      emptyValue: 'keep',
    })
    // What the library answers on its own: an empty string everywhere, because that is what
    // the parse produced, and `errors` says what it costs.
    expect(result.value).toStrictEqual({ S: '', L: '', O: '', Flag: '' })
    expect(result.errors.length).toBeGreaterThan(0)

    settleByDeclaredType(result.value, result.emptyMembers, typed)
    expect(result.value).toStrictEqual({ S: '', L: [], O: {} })
  })

  it('settles the members of a record the list wrapped, at the path it reported', async () => {
    const listSchema = {
      type: 'array',
      items: typed,
    }
    const result = await jsonRepairResult('{ S:, L: }', listSchema, {
      emptyValue: 'keep',
    })
    expect(result.emptyMembers).toEqual([
      { path: [0], key: 'S', created: true },
      { path: [0], key: 'L', created: true },
    ])
    settleByDeclaredType(result.value, result.emptyMembers, listSchema)
    expect(result.value).toStrictEqual([{ S: '', L: [] }])
  })
})
