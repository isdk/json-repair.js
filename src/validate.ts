import { SchemaWalker } from './walker/index.js'
import type { JSONPath, ValidationError } from './types.js'

/**
 * A small JSON Schema validator, kept inside this package on purpose: the repair already
 * knows the Schema through `SchemaWalker`, and the two things a caller needs after a repair
 * are "does this still fail?" (to decide whether another model call is worth it) and "where
 * does it fail?" (to tell the model). Pulling in a full validator would duplicate the
 * walking this library already does.
 *
 * The keywords covered are the ones that describe a shape an LLM can get wrong: `type`
 * (including `integer` and unions), `required`, `properties`, `patternProperties`,
 * `additionalProperties` (the Schema's own, or the default `RepairOptions.additionalProperties`
 * gives it), `items`,
 * `enum`, `const`, `pattern`, `format` for dates and times, numeric bounds, string length and
 * array length. Unknown keywords are ignored, and so is everything below a Schema that says
 * nothing.
 *
 * `allOf` / `anyOf` / `oneOf` are read where they describe the level - `SchemaWalker` folds
 * their types, declared names, `items` and listed values into it before this validator sees it,
 * and every `allOf` branch contributes its constraints. What is still not evaluated is what
 * belongs to one branch of an `anyOf` / `oneOf` (`pattern`, the bounds, `required`) and
 * `if` / `then` / `else`: a constraint that only one alternative makes is not a constraint on
 * the value, and reporting it would be reporting an error the Schema does not make.
 */
export function validateValue(
  value: any,
  walker: SchemaWalker
): ValidationError[] {
  const errors: ValidationError[] = []
  walkValue(value, [], walker, errors)
  return errors
}

/**
 * Renders validation errors the way a repair prompt needs them: one `path: message` line
 * each, short enough that a 360M-parameter model still follows it. Paths point at the field,
 * so the model has something concrete to fix rather than a document to re-read.
 *
 * @param limit - How many lines to emit. More than a handful of simultaneous complaints is
 * wasted on a small model; it fixes the first few and breaks the rest.
 */
export function renderValidatorErrors(
  errors: ValidationError[],
  limit = 6
): string {
  return errors
    .slice(0, limit)
    .map((error) => `- ${renderPath(error.path)}: ${error.message}`)
    .join('\n')
}

function renderPath(path: JSONPath): string {
  return path.length === 0 ? '<root>' : path.join('.')
}

function walkValue(
  value: any,
  path: JSONPath,
  walker: SchemaWalker,
  errors: ValidationError[]
): void {
  const schema = walker.getSchemaForPath(path)
  if (!schema || Object.keys(schema).length === 0) return

  checkShape(value, schema, path, errors)

  if (Array.isArray(value)) {
    if (schema.items) {
      value.forEach((_item, index) =>
        walkValue(value[index], [...path, index], walker, errors)
      )
    }
    return
  }

  if (value !== null && typeof value === 'object') {
    const required = Array.isArray(schema.required) ? schema.required : []
    for (const key of required) {
      if (!Object.hasOwn(value, key) || value[key] === undefined) {
        errors.push({
          path: [...path, key],
          message: 'missing required property',
        })
      }
    }

    for (const key of ownKeys(value)) {
      if (!walker.allowsProperty(path, key)) {
        errors.push({
          path: [...path, key],
          message: 'property is not declared by the Schema',
        })
      }
      walkValue(value[key], [...path, key], walker, errors)
    }
  }
}

function checkShape(
  value: any,
  schema: any,
  path: JSONPath,
  errors: ValidationError[]
): void {
  const actual = jsonType(value)

  if (schema.type !== undefined) {
    const expected: string[] = Array.isArray(schema.type)
      ? schema.type
      : [schema.type]
    if (!expected.some((type) => matchesType(value, type, actual))) {
      errors.push({
        path,
        message: `expected ${expected.join(' or ')}, got ${actual}`,
      })
    }
  }

  if ('const' in schema && !matchesValue(value, schema.const)) {
    errors.push({
      path,
      message: `expected the constant ${JSON.stringify(schema.const)}`,
    })
  }

  if (Array.isArray(schema.enum)) {
    const hit = schema.enum.some((option: any) => matchesValue(value, option))
    if (!hit) {
      errors.push({
        path,
        message: `expected one of ${schema.enum.map((o: any) => JSON.stringify(o)).join(', ')}, got ${JSON.stringify(value)}`,
      })
    }
  }

  if (typeof value === 'string') {
    if (
      typeof schema.pattern === 'string' &&
      !matchesPattern(value, schema.pattern)
    ) {
      errors.push({ path, message: `does not match pattern ${schema.pattern}` })
    }
    if (
      typeof schema.format === 'string' &&
      !matchesFormat(value, schema.format)
    ) {
      errors.push({ path, message: `does not match format ${schema.format}` })
    }
    if (
      typeof schema.minLength === 'number' &&
      value.length < schema.minLength
    ) {
      errors.push({
        path,
        message: `shorter than minLength ${schema.minLength}`,
      })
    }
    if (
      typeof schema.maxLength === 'number' &&
      value.length > schema.maxLength
    ) {
      errors.push({
        path,
        message: `longer than maxLength ${schema.maxLength}`,
      })
    }
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      errors.push({ path, message: `below minimum ${schema.minimum}` })
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      errors.push({ path, message: `above maximum ${schema.maximum}` })
    }
    if (
      schema.exclusiveMinimum === true &&
      typeof schema.minimum === 'number' &&
      value === schema.minimum
    ) {
      errors.push({ path, message: `must be above minimum ${schema.minimum}` })
    }
    if (
      schema.exclusiveMaximum === true &&
      typeof schema.maximum === 'number' &&
      value === schema.maximum
    ) {
      errors.push({ path, message: `must be below maximum ${schema.maximum}` })
    }
  }

  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) {
      errors.push({ path, message: `fewer than minItems ${schema.minItems}` })
    }
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) {
      errors.push({ path, message: `more than maxItems ${schema.maxItems}` })
    }
  }
}

/**
 * Whether `value` is `option`, the question `const` and `enum` both ask: identity, the same
 * content for an object or array, or the same number spelled two ways.
 */
function matchesValue(value: any, option: any): boolean {
  return sameValue(value, option) || sameNumber(value, option)
}

/**
 * Whether two values hold the same thing. A parsed document never holds the Schema's own object,
 * so objects and arrays are compared by content with JSON's own comparison - which keeps a string
 * distinct from the number, boolean or null it spells. Members written in another order are other
 * content here; a document that reorders members is rare beside one that means something else.
 */
function sameValue(a: any, b: any): boolean {
  if (a === b) return true
  if (a === null || b === null) return false
  if (typeof a !== 'object' || typeof b !== 'object') return false
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/**
 * Whether the two spell the same number. This is the one gap the repair leaves to bridge: it
 * may hand back text where the Schema lists a number (`"3"` for `enum: [3]`), because that is
 * what the document wrote. `const` answers it the same way, so that the two keywords cannot
 * disagree about one value.
 *
 * Comparing the string form of anything else is not agreement but coincidence: `true` and
 * `"true"`, `null` and `"null"`, `[]` and `""` all print alike, and a Schema that lists one of
 * them has ruled the others out. An unreported error also flatters a fragment's score, which
 * is what the candidate ranking reads first.
 */
function sameNumber(option: any, value: any): boolean {
  const a = numericText(option)
  const b = numericText(value)
  return a !== null && b !== null && a === b
}

/** The number a value spells, or `null` when it spells something else. */
function numericText(value: any): string | null {
  if (typeof value === 'number')
    return Number.isFinite(value) ? String(value) : null
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return null
  const n = Number(text)
  return Number.isFinite(n) ? String(n) : null
}

function matchesType(value: any, expected: string, actual: string): boolean {
  if (expected === actual) return true
  if (expected === 'integer')
    return actual === 'number' && Number.isInteger(value)
  return false
}

function matchesPattern(value: string, pattern: string): boolean {
  try {
    return new RegExp(pattern).test(value)
  } catch {
    // A pattern the host regex engine cannot compile is not the document's fault.
    return true
  }
}

const FORMATS: Record<string, RegExp> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  'date-time':
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/,
  time: /^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/,
  email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  uri: /^[a-z][a-z0-9+.-]*:\S*/i,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
}

function matchesFormat(value: string, format: string): boolean {
  const pattern = FORMATS[format]
  return !pattern || pattern.test(value)
}

function jsonType(value: any): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (value === undefined) return 'undefined'
  return typeof value
}

function ownKeys(value: object): string[] {
  return Object.keys(value)
}
