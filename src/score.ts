import { SchemaWalker } from './walker/index.js'
import type { CandidateScore, JSONPath, RepairFlag } from './types.js'

/**
 * How well a value fits the Schema, measured rather than felt.
 *
 * Counting declared keys is not the same as counting keys a model happened to write. Two
 * real failure modes make that difference decisive:
 *
 * - A model that copies the Schema into its answer (`type`, `properties`, `required`, ...)
 *   produces the fragment with the *most* keys and the least data.
 * - A model that answers with `"name": ""` satisfies `type: string` exactly and says nothing.
 *
 * So coverage counts only fields carrying a usable value, and keys the Schema never declared
 * are counted against the fragment.
 */
export function scoreCandidate(
  value: any,
  walker: SchemaWalker
): { score: CandidateScore; flags: RepairFlag[] } {
  const score: CandidateScore = {
    errors: 0,
    requiredCovered: 0,
    declaredCovered: 0,
    undeclaredKeys: 0,
    schemaEchoKeys: 0,
  }
  const flags = new Set<RepairFlag>()
  let schemaEcho = 0

  const walk = (current: any, path: JSONPath): void => {
    const schema = walker.getSchemaForPath(path)
    if (!schema) return

    if (
      current !== null &&
      typeof current === 'object' &&
      !Array.isArray(current)
    ) {
      const properties = schema.properties
      const required = new Set(
        Array.isArray(schema.required) ? schema.required : []
      )

      if (properties) {
        for (const key of Object.keys(properties)) {
          if (!Object.hasOwn(current, key) || current[key] === undefined)
            continue
          if (isUsable(current[key], properties[key])) {
            score.declaredCovered++
            if (required.has(key)) score.requiredCovered++
          } else if (
            required.has(key) &&
            typeof current[key] === 'string' &&
            current[key].trim() === ''
          ) {
            // Schema-valid and information-free: the failure the paper calls out as the
            // price of optimising for validator acceptance.
            flags.add('empty-required')
          }
        }
      }

      for (const key of Object.keys(current)) {
        if (properties && !(key in properties)) {
          score.undeclaredKeys++
          if (SCHEMA_KEYWORDS.has(key)) {
            score.schemaEchoKeys++
            schemaEcho++
          }
        }
        walk(current[key], [...path, key])
      }
      return
    }

    if (Array.isArray(current)) {
      current.forEach((_item, index) => walk(current[index], [...path, index]))
    }
  }

  walk(value, [])

  // One stray `type` key is a model's vocabulary; several Schema keywords in a row is the
  // model having reproduced the Schema itself.
  if (schemaEcho >= 2) flags.add('schema-echo-detected')

  return { score, flags: [...flags] }
}

/**
 * Whether the text of a fragment reads like the model reproduced the Schema instead of
 * filling it in. This cannot be found in the parsed value: the echo is usually swallowed by
 * greedy capture on the way to the real keys, and it is still the same failure.
 */
export function looksLikeSchemaEcho(text: string): boolean {
  const keywords = text.match(SCHEMA_KEYWORD_KEY)
  return (keywords?.length ?? 0) >= 2
}

const SCHEMA_KEYWORD_KEY =
  /(?:^|[{,]\s*)(?:\$schema|\$id|\$ref|\$defs|additionalProperties|properties|required|definitions|enum|anyOf|allOf|oneOf|items)\s*:/g

/** Whether a value actually says something, given what the Schema allows. */
function isUsable(value: any, schema: any): boolean {
  if (value === undefined) return false
  if (value === null) {
    const types: string[] = Array.isArray(schema?.type)
      ? schema.type
      : schema?.type
        ? [schema.type]
        : []
    return types.includes('null')
  }
  if (typeof value === 'string') return value.trim() !== ''
  if (typeof value === 'object') return true
  return true
}

/**
 * Compare two scores the way {@link RepairOptions.onMultiple} promises: fewer errors first,
 * then more `required` fields with real values, then more declared fields, then fewer keys
 * the Schema never asked for.
 *
 * @returns a negative number when `a` should win, positive when `b` should.
 */
export function compareScores(a: CandidateScore, b: CandidateScore): number {
  return (
    a.errors - b.errors ||
    b.requiredCovered - a.requiredCovered ||
    b.declaredCovered - a.declaredCovered ||
    a.schemaEchoKeys - b.schemaEchoKeys
  )
}

const SCHEMA_KEYWORDS = new Set([
  'type',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'enum',
  'allOf',
  'anyOf',
  'oneOf',
  'not',
  'format',
  'pattern',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'definitions',
  '$defs',
  '$schema',
  '$id',
  '$ref',
  'title',
  'description',
  'default',
])
