import { dereference } from '@apidevtools/json-schema-ref-parser'
import { cloneDeep } from 'lodash-es'
import { BoundedCache, PATTERN_CACHE_MAX } from '../cache.js'
import { foldKeyName, keyMatchingOf, ResolvedKeyMatching } from '../options.js'
import { JSONPath, RepairOptions } from '../types.js'

/**
 * What one flatten pass shares: every Schema node it has already built, and every branch it has
 * already applied to a node. Both exist for the same reason - a `$ref` to an ancestor turns the
 * Schema into a graph, and a graph has to be walked, not followed forever.
 */
type FlattenContext = {
  nodes: Map<any, any>
  merged: Map<any, Set<any>>
}

/**
 * Navigates through a JSON Schema based on a JSON Path.
 * Handles $ref resolution and provides type information for specific paths.
 *
 * Before it is walked, the Schema is also flattened over the keywords that describe the same
 * value from another angle - `allOf`, `anyOf` and `oneOf` - so a type or a property declared
 * inside one of them is still seen at the level it describes.
 */
export class SchemaWalker {
  private dereferencedSchema: any

  private options: RepairOptions

  /** `options.keyMatching`, read once. See {@link SchemaWalker.keyMatching}. */
  private resolvedKeyMatching?: ResolvedKeyMatching

  private constructor(schema: any, options: RepairOptions = {}) {
    this.dereferencedSchema = schema
    this.options = options
  }

  /**
   * Static factory method to create a SchemaWalker instance.
   * Asynchronously dereferences the provided JSON Schema, then flattens its combinators.
   *
   * The Schema is dereferenced on a deep copy: `$RefParser.dereference()` replaces every
   * `$ref` in place, which would otherwise rewrite the object the caller passed in. Both
   * that copy and the flattening stay inside the walker.
   *
   * @param schema - The JSON Schema object to walk.
   * @param options - Repair options that concern the Schema itself (`keyMatching`).
   * @returns A promise that resolves to a SchemaWalker instance.
   */
  static async create(
    schema: any,
    options: RepairOptions = {}
  ): Promise<SchemaWalker> {
    if (!schema) {
      return new SchemaWalker({}, options)
    }
    const dereferenced = await dereference(cloneDeep(schema))
    return new SchemaWalker(SchemaWalker.flatten(dereferenced), options)
  }

  /** Keywords that describe the value at a level instead of a deeper one. */
  private static readonly COMBINATORS: string[] = ['allOf', 'anyOf', 'oneOf']

  /** Keywords whose value is a map of name to sub-schema. */
  private static readonly SCHEMA_MAPS: string[] = [
    'properties',
    'patternProperties',
    '$defs',
    'definitions',
  ]

  /** Keywords whose value is a sub-schema, or a list of them. */
  private static readonly SCHEMA_NODES: string[] = [
    'items',
    'additionalItems',
    'additionalProperties',
    'contains',
    'not',
    'propertyNames',
  ]

  /**
   * What an `anyOf` / `oneOf` branch may add to the level it describes.
   *
   * A branch that applies only sometimes can still say what the value may be (`type`), which
   * names the level may hold (`properties`), what a list holds (`items`) and which values are
   * listed (`enum`) - folding those in is what lets the walker navigate and coerce a Schema
   * built out of branches. A branch's own constraints (`pattern`, `required`, the bounds) say
   * something about that branch alone, so they are left where they are rather than merged into
   * a level that may be using a different branch.
   */
  private static readonly SHARED_KEYWORDS: string[] = [
    'type',
    'properties',
    'patternProperties',
    'items',
    'additionalItems',
    'enum',
  ]

  /**
   * Folds `allOf` / `anyOf` / `oneOf` into the level they describe.
   *
   * Without this the node the walker hands back for a path is `{ anyOf: [{ type: 'string' }] }`:
   * `type` is missing, so `coerceValue()` leaves the scalar exactly as the document wrote it and
   * `validateValue()` finds nothing to complain about - the same value coerces under
   * `{ type: 'string' }` and not under a branch that says the same thing.
   *
   * - `allOf`: every branch applies, so a branch merges into the level completely, its
   *   constraints included.
   * - `anyOf` / `oneOf`: one branch applies, so only {@link SHARED_KEYWORDS} merge.
   *
   * Where a level and a branch say different things about one thing, the types are listed
   * together (`type: ['string', 'number']`) - the Schema allows either, so a value that already
   * reads as one of them is left alone and only a value that matches none gets coerced.
   *
   * The pass runs once per Schema and keeps a recursive Schema cyclic instead of endless:
   * a node already seen is reused, and a branch is never merged into a node twice.
   */
  private static flatten(schema: any): any {
    return SchemaWalker.flattenNode(schema, {
      nodes: new Map(),
      merged: new Map(),
    })
  }

  /** The sub-schemas held by a map keyword (`properties`, `$defs`, ...). */
  private static flattenMap(map: any, context: FlattenContext): any {
    if (!map || typeof map !== 'object') return map
    const flat: any = {}
    for (const [name, value] of Object.entries(map))
      flat[name] = SchemaWalker.flattenNode(value, context)
    return flat
  }

  /**
   * The flattened form of one Schema node: its own keywords, its sub-schemas flattened below
   * them, and its branches applied. `const`, `enum` and `default` hold data rather than
   * sub-schemas, so they are copied and never walked - a document's own value may well contain
   * the word `allOf`.
   */
  private static flattenNode(node: any, context: FlattenContext): any {
    if (!node || typeof node !== 'object') return node
    const seen = context.nodes.get(node)
    if (seen) return seen

    const flat: any = {}
    context.nodes.set(node, flat)

    for (const [keyword, value] of Object.entries(node)) {
      if (SchemaWalker.COMBINATORS.includes(keyword)) continue
      if (SchemaWalker.SCHEMA_MAPS.includes(keyword))
        flat[keyword] = SchemaWalker.flattenMap(value, context)
      else if (SchemaWalker.SCHEMA_NODES.includes(keyword))
        flat[keyword] = Array.isArray(value)
          ? value.map((item) => SchemaWalker.flattenNode(item, context))
          : SchemaWalker.flattenNode(value, context)
      // Everything else is data or a constraint on the value: `const`, `enum`, `default`,
      // `pattern`, the bounds. Copied as written, never walked.
      else flat[keyword] = value
    }

    for (const keyword of SchemaWalker.COMBINATORS) {
      const branches = node[keyword]
      if (!Array.isArray(branches)) continue
      const every = keyword === 'allOf'
      for (const branch of branches) {
        const flatBranch = SchemaWalker.flattenNode(branch, context)
        if (flatBranch && typeof flatBranch === 'object')
          SchemaWalker.mergeInto(flat, flatBranch, every, context)
      }
    }

    return flat
  }

  /**
   * Applies one branch to the level it describes: `every` when the branch always applies
   * (`allOf`), `one` when it applies only if chosen (`anyOf` / `oneOf`).
   */
  private static mergeInto(
    target: any,
    branch: any,
    every: boolean,
    context: FlattenContext
  ): void {
    let done = context.merged.get(target)
    if (!done) {
      done = new Set()
      context.merged.set(target, done)
    }
    if (done.has(branch)) return
    done.add(branch)

    for (const [keyword, value] of Object.entries(branch)) {
      if (!every && !SchemaWalker.SHARED_KEYWORDS.includes(keyword)) continue

      if (keyword === 'type') {
        const types = SchemaWalker.unique(target.type, value)
        target.type = types.length === 1 ? types[0] : types
      } else if (keyword === 'enum') {
        target.enum = SchemaWalker.unique(target.enum, value)
      } else if (keyword === 'required') {
        // A name every branch requires is required; one that only some branches require is not.
        if (every) target.required = SchemaWalker.unique(target.required, value)
      } else if (keyword === 'properties' || keyword === 'patternProperties') {
        const mine = (target[keyword] ??= {})
        for (const [name, sub] of Object.entries(
          value as Record<string, any>
        )) {
          if (!mine[name]) mine[name] = sub
          else SchemaWalker.mergeInto(mine[name], sub, every, context)
        }
      } else if (!(keyword in target)) {
        // The level says it itself; a branch only fills a gap.
        target[keyword] = value
      }
    }
  }

  /** The two lists together, without repeating what both already say. */
  private static unique(a: any, b: any): any[] {
    const values = Array.isArray(a) ? a : a === undefined ? [] : [a]
    for (const value of Array.isArray(b) ? b : b === undefined ? [] : [b]) {
      if (!values.includes(value)) values.push(value)
    }
    return values
  }

  /**
   * Retrieves the sub-schema for a given JSON path.
   *
   * A key the Schema does not name is described by a `patternProperties` entry that matches it,
   * or by the level's effective `additionalProperties` when that is a Schema itself - which is
   * how one declaration covers a whole free-form map.
   *
   * @param path - The path to navigate to.
   * @returns The sub-schema at the specified path, or undefined if not found.
   */
  getSchemaForPath(path: JSONPath): any {
    let current = this.dereferencedSchema
    for (const segment of path) {
      if (!current) return undefined
      if (
        current.type === 'object' ||
        current.properties ||
        current.patternProperties
      ) {
        current =
          current.properties?.[segment] ??
          this.patternSchemaForNode(current, segment) ??
          this.valueSchemaOf(current)
      } else if (current.type === 'array' || current.items) {
        current = Array.isArray(current.items)
          ? current.items[segment as number] || current.additionalItems
          : current.items
      } else if (Object.keys(current).length === 0) {
        // Empty schema matches anything, but we don't have a sub-schema for children
        return {}
      } else {
        return undefined
      }
    }
    return current
  }

  /**
   * The `additionalProperties` value that applies at `path`: what the Schema says there, or
   * what {@link RepairOptions.additionalProperties} says for every level that does not.
   *
   * Neither speaking means the JSON Schema default: any value is allowed.
   */
  additionalPropertiesAt(path: JSONPath): unknown {
    return this.effectiveAdditionalProperties(this.getSchemaForPath(path))
  }

  /**
   * The keyword value that governs the children of a Schema node - the node's own if it states
   * one, the option's otherwise, and JSON Schema's own assumption (`true`) when neither does.
   */
  private effectiveAdditionalProperties(node: any): unknown {
    const own = node?.additionalProperties
    return own !== undefined ? own : (this.options.additionalProperties ?? true)
  }

  /**
   * The sub-schema one of those children gets when the node names no property for it, or
   * `undefined` when the effective keyword names none (`true`, `false`).
   *
   * This is what lets one Schema describe a whole free-form map: the value of an undeclared
   * key is coerced and validated against it, exactly as a declared property's value is.
   */
  private valueSchemaOf(node: any): any {
    const value = this.effectiveAdditionalProperties(node)
    return typeof value === 'object' && value !== null ? value : undefined
  }

  /**
   * The `patternProperties` Schema that names `key` at `path` - the first pattern it matches.
   *
   * A pattern is a key the level describes by shape rather than by name, so it carries the same
   * three things a declared property does: what the value is, whether it fits, and whether the
   * key belongs here.
   */
  patternSchemaFor(path: JSONPath, key: string | number): any {
    return this.patternSchemaForNode(this.getSchemaForPath(path), key)
  }

  /** What one Schema node's `patternProperties` says about `key`, or `undefined`. */
  private patternSchemaForNode(node: any, key: string | number): any {
    if (typeof key !== 'string') return undefined
    for (const [pattern, schema] of SchemaWalker.patternEntries(node)) {
      if (SchemaWalker.patternOf(pattern)?.test(key)) return schema
    }
    return undefined
  }

  /**
   * Whether a `patternProperties` entry at `path` covers `key`, so it is not an extra one.
   *
   * A pattern the host engine cannot compile covers every key and describes none: failing to
   * read the guard is no reason to call the document's key extra (and drop it under
   * `additionalProperties: false`), and no reason to invent a type for it either.
   */
  matchesKeyPattern(path: JSONPath, key: string): boolean {
    const node = this.getSchemaForPath(path)
    if (this.patternSchemaForNode(node, key) !== undefined) return true
    return SchemaWalker.patternEntries(node).some(
      ([pattern]) => SchemaWalker.patternOf(pattern) === null
    )
  }

  /** Whether the level at `path` describes keys by shape at all. */
  hasKeyPatterns(path: JSONPath): boolean {
    return SchemaWalker.patternEntries(this.getSchemaForPath(path)).length > 0
  }

  private static patternEntries(node: any): [string, any][] {
    const patterns = node?.patternProperties
    return patterns && typeof patterns === 'object'
      ? Object.entries(patterns)
      : []
  }

  /**
   * The compiled pattern, or `null` when the host regex engine cannot compile it. The same
   * patterns are asked again for every key of every document, so they are kept compiled.
   */
  private static readonly patterns = new BoundedCache<string, RegExp | null>(
    PATTERN_CACHE_MAX
  )

  private static patternOf(pattern: string): RegExp | null {
    return SchemaWalker.patterns.compute(pattern, (text) => {
      try {
        return new RegExp(text)
      } catch {
        return null
      }
    })
  }

  /**
   * Determines if a property key is valid for the given path according to the Schema.
   *
   * @param path - The current parent path.
   * @param key - The property key to check.
   * @returns True if the property is defined in the Schema or allowed by additionalProperties.
   */
  isValidProperty(path: JSONPath, key: string): boolean {
    const schema = this.getSchemaForPath(path)
    if (!schema) return true // No schema means anything is valid

    // If it's an empty schema, it allows everything
    if (Object.keys(schema).length === 0) return true

    if (schema.type && schema.type !== 'object') return false

    return this.allowsProperty(path, key)
  }

  /**
   * Whether the level at `path` may hold `key` at all: it is declared there, or the effective
   * {@link additionalPropertiesAt} allows keys the Schema does not name.
   *
   * A level that declares no property names is free-form: none of its keys is an "extra" one,
   * so `additionalProperties: false` never empties it. That is the one place the repair reads
   * the keyword more loosely than strict JSON Schema does, and it is deliberate - emptying a
   * `labels` or `metadata` map is destroying the answer, not tightening it.
   */
  allowsProperty(path: JSONPath, key: string): boolean {
    if (this.matchProperty(path, key) !== null) return true
    if (this.matchesKeyPattern(path, key)) return true
    if (this.additionalPropertiesAt(path) !== false) return true
    // Free-form means no names and no key shapes declared - nothing that could call a key extra.
    return !(this.hasDeclaredProperties(path) || this.hasKeyPatterns(path))
  }

  /**
   * Resolves an incoming property name to the name declared by the Schema at `path`.
   *
   * Without `keyMatching` this only accepts an exact declaration. The selected forms say what
   * may differ from it: `case` ignores letter case, `separators` ignores the word boundary
   * (`user_name` / `userName` / `USER NAME`), and `aliases` adds the alternative names the
   * Schema declares under a keyword this library does not read. A function matcher decides
   * itself and may return a name the Schema does not declare.
   *
   * Besides renaming, the result is what makes a key a breakpoint for greedy string capture:
   * the parser calls this while deciding whether an upcoming `key:` ends the value in front of it.
   *
   * @param path - The current parent path.
   * @param key - The property key found in the broken document.
   * @returns The canonical Schema property name, or `null` when nothing matches.
   */
  matchProperty(path: JSONPath, key: string): string | null {
    const properties = this.declaredPropertyNames(path)
    if (properties.includes(key)) return key

    const match = this.keyMatching
    if (match.matcher) {
      const mapped = match.matcher(key, properties)
      return typeof mapped === 'string' && mapped !== '' ? mapped : null
    }
    if (properties.length === 0) return null

    const wanted = foldKeyName(key, match)
    const folding = match.foldCase || match.separators !== null

    // Names the Schema declares under another keyword (`aliases`) win over the fold: they are
    // declared spellings, not guesses, and they are checked only where their owner is declared.
    for (const [canonical, spellings] of Object.entries(match.aliases)) {
      if (!properties.includes(canonical)) continue
      if (spellings.some((name) => foldKeyName(name, match) === wanted))
        return canonical
    }
    // With no form selected, an exact declaration was the only possible match and it returned
    // above, so there is nothing to search for.
    if (!folding) return null
    return (
      properties.find((name) => foldKeyName(name, match) === wanted) ?? null
    )
  }

  /**
   * The resolved `options.keyMatching` this walker was built with - the one place the option is
   * read. The parser asks for it rather than reading the option itself: `keyMatching` describes
   * how the Schema's names may be spelled, so a walker built with it (the documented way to
   * reuse a Schema) has to give the same answer to every reader, both the key lookup above and
   * the parser's scan for a declared key written across several words.
   *
   * Cached: it does not change while this walker lives.
   */
  get keyMatching(): ResolvedKeyMatching {
    if (!this.resolvedKeyMatching)
      this.resolvedKeyMatching = keyMatchingOf(this.options.keyMatching)
    return this.resolvedKeyMatching
  }

  /**
   * The property names the Schema declares at `path` (empty when the level is free-form).
   */
  declaredPropertyNames(path: JSONPath): string[] {
    const properties = this.getSchemaForPath(path)?.properties
    return properties ? Object.keys(properties) : []
  }

  /**
   * Whether a property name is explicitly declared in the Schema at the given path.
   *
   * @param path - The current parent path.
   * @param key - The property key to check.
   * @returns True only when `key` appears in the Schema `properties` of that path.
   */
  isDeclaredProperty(path: JSONPath, key: string): boolean {
    const schema = this.getSchemaForPath(path)
    return (
      !!schema?.properties &&
      Object.prototype.hasOwnProperty.call(schema.properties, key)
    )
  }

  /**
   * Whether the Schema at the given path declares any property names at all.
   * Used to decide whether key matching can be strict or has to stay lenient.
   *
   * `patternProperties` declares keys of another kind - see {@link hasKeyPatterns}.
   *
   * @param path - The current parent path.
   */
  hasDeclaredProperties(path: JSONPath): boolean {
    const schema = this.getSchemaForPath(path)
    return !!schema?.properties && Object.keys(schema.properties).length > 0
  }

  /**
   * Gets the expected types for a specific property at a given path.
   *
   * @param path - The current parent path.
   * @param key - The property key.
   * @returns An array of expected type strings (e.g., ["string", "number"]).
   */
  getExpectedTypes(path: JSONPath, key: string): string[] {
    const parentSchema = this.getSchemaForPath(path)
    const propSchema =
      parentSchema?.properties?.[key] ??
      this.patternSchemaForNode(parentSchema, key) ??
      this.valueSchemaOf(parentSchema)
    if (!propSchema) return []

    if (Array.isArray(propSchema.type)) return propSchema.type
    if (propSchema.type) return [propSchema.type]
    return []
  }
}
