import { BoundedCache, PATTERN_CACHE_MAX } from './cache.js'
import { SchemaWalker } from './walker/index.js'
import {
  COMMENT_DEFAULT,
  COMMENT_STYLES,
  LITERAL_DIALECTS,
  selection,
} from './options.js'
import type {
  CommentStyle,
  JSONPath,
  LiteralDialect,
  RepairFlag,
  RepairOptions,
} from './types.js'

/**
 * How many characters the boundary probe reads for one property name.
 *
 * While a value is being captured the parser asks at every position whether a property name
 * follows. Reading a name means reading it whole, so an unbounded scan reads to the end of the
 * run at every position - which makes a long value quadratic, and a CJK answer (nothing but
 * punctuation ends a run of Chinese text) is exactly where that costs. A property name longer
 * than this is not a key the model meant to write; it is content, and it stays in the value.
 */
const KEY_PROBE_MAX = 512

/**
 * A property name and its colon: `"Official language":`, `'a, b':`, `userName:`. The three
 * quantifiers are capped by {@link KEY_PROBE_MAX} for the reason given there.
 */
const KEY_PATTERN = new RegExp(
  String.raw`^\s*(?:"((?:\\.|[^"\\]){0,${KEY_PROBE_MAX}})"|'((?:\\.|[^'\\]){0,${KEY_PROBE_MAX}})'|([^\s"',:{}\[\]]{1,${KEY_PROBE_MAX}}))\s*:`
)

/**
 * A member the input named and left empty: where it lives, and whether the parse wrote a
 * value into it.
 *
 * The parser records these rather than deciding what they should hold. The shape of an absent
 * value is the caller's call ({@link RepairOptions.emptyValue}), and the answer has to be
 * settled once the fragment has won - deciding it during parsing would change how rival
 * fragments score.
 */
export interface EmptyMember {
  /** The path of the object holding the member, as the Schema sees it. */
  path: JSONPath
  /** The member's name: the key a level declares, or the index of a list element. */
  key: string | number
  /**
   * Whether a value was written into the member (`V:` closed by `}` gives `''`, so `true`) or
   * whether the input simply ran out behind the key (`{"V":` leaves a key with nothing behind
   * it, so `false`). An empty list element counts as written: the position itself is something
   * the repair made.
   */
  created: boolean
}

/**
 * A state-machine based parser that repairs and extracts structured data from broken JSON strings.
 * It uses a JSON Schema to guide the parsing process, especially for handling ambiguous or missing syntax.
 */
export class RepairParser {
  private input: string = ''
  private pos: number = 0
  private pathStack: JSONPath = []
  private walker: SchemaWalker
  private options: RepairOptions
  private readFlags = new Set<RepairFlag>()
  /**
   * Text the parser deliberately dropped - a key the output never finished, dropped as a
   * fragment rather than merged into the field before it. Reported to the caller, because text
   * never goes away silently.
   */
  private dropped: string[] = []
  /** Members the input named and left empty (see {@link EmptyMember}). */
  private emptyList: EmptyMember[] = []
  private readonly commentStyles: CommentStyle[]
  private readonly literalDialects: LiteralDialect[]

  /**
   * Creates a new RepairParser instance.
   *
   * @param walker - An initialized SchemaWalker instance for Schema guidance.
   * @param options - Configuration options for the repair process.
   */
  constructor(walker: SchemaWalker, options: RepairOptions = {}) {
    this.walker = walker
    this.options = {
      coerceTypes: true,
      ...options,
    }
    this.commentStyles = selection(
      this.options.comments,
      COMMENT_STYLES,
      COMMENT_DEFAULT
    )
    this.literalDialects = selection(
      this.options.literals,
      LITERAL_DIALECTS,
      LITERAL_DIALECTS
    )
  }

  /**
   * Where the last {@link parse} call stopped, as an offset into the trimmed string the
   * parser worked on. Whatever follows it is not part of the document - the text a caller
   * needs when it wants to know what a repair left behind.
   */
  get consumed(): number {
    return this.pos
  }

  /** The text the last {@link parse} call dropped as an unfinished fragment. */
  get droppedText(): readonly string[] {
    return this.dropped
  }

  /**
   * The members the last {@link parse} call named and left empty, in the order they were read.
   * See {@link EmptyMember}.
   */
  get emptyMembers(): readonly EmptyMember[] {
    return this.emptyList
  }

  /** How the last {@link parse} call read the document (see {@link RepairFlag}). */
  get flags(): ReadonlySet<RepairFlag> {
    return this.readFlags
  }

  /** The text after the parsed document, as the parser saw it (see {@link consumed}). */
  get remainder(): string {
    return this.input.slice(this.pos)
  }

  /**
   * Parses the input string and returns the repaired JavaScript object.
   *
   * @param input - The potentially broken JSON string.
   * @returns The parsed and repaired object.
   */
  parse(input: string): any {
    this.input = input.trim()
    this.pos = 0
    this.pathStack = []
    this.cachedPath = null
    this.cachedDeclaredKeys = []
    this.readFlags.clear()
    this.dropped = []
    this.emptyList = []
    return this.consumeValue()
  }

  /**
   * Consumes a single value from the input.
   * Uses Schema guidance to decide whether to use standard parsing or greedy capture.
   */
  private consumeValue(): any {
    this.skipWhitespace()
    if (this.pos >= this.input.length) return undefined

    const char = this.peek()
    const currentSchema = this.walker.getSchemaForPath(this.pathStack)

    // The depth of the document is bounded before recursing into it: the parser, the
    // validator and the candidate scorer all walk the structure recursively, and a document
    // nested deeper than the host stack would end in `RangeError`, which is not an outcome the
    // caller can report on. At the limit the parse stops here - the containers above close as
    // usual, the text never read is listed in `discarded`, and `nesting-limited` says why the
    // answer came back shallow.
    if (
      this.pathStack.length >= RepairParser.MAX_NESTING &&
      (char === '[' ||
        char === '{' ||
        (this.options.wrapArrays !== false &&
          RepairParser.declaresArray(currentSchema) &&
          this.isLookingAtKey([...this.pathStack, 0])) ||
        (RepairParser.declaresObject(currentSchema) &&
          this.isLookingAtKey(this.pathStack)))
    ) {
      this.readFlags.add('nesting-limited')
      return undefined
    }

    // 1. Structured types (supports implicit objects)
    if (char === '[') {
      return this.consumeArray()
    }
    // The Schema declares a list and the document gives records side by side, with or
    // without their braces: `name: Noah, age: 30\nname: Ada, age: 25`. The structure is
    // declared, so reading the siblings as items is not a guess. This is checked before the
    // object branch so a brace-led record still becomes an item; `wrapArrays: false` opts out
    // of turning one record into a list.
    if (
      this.options.wrapArrays !== false &&
      RepairParser.declaresArray(currentSchema) &&
      (char === '{' || this.isLookingAtKey([...this.pathStack, 0]))
    ) {
      return this.consumeArray(true)
    }
    if (
      char === '{' ||
      (RepairParser.declaresObject(currentSchema) &&
        this.isLookingAtKey(this.pathStack))
    ) {
      return this.consumeObject()
    }

    const startPos = this.pos

    // 2. Try the strict (standard JSON) path for scalars.
    const strict = this.tryConsumeStrictValue(char)
    if (strict.ok) {
      if (this.options.coerceTypes && currentSchema) {
        // `raw` is the text the strict parse consumed; coercion to a declared `string`
        // needs it, because `String(JSON.parse('01234'))` has already dropped the zeros.
        return this.coerceValue(strict.value, currentSchema, strict.raw)
      }
      return strict.value
    }

    // 3. A quoted value whose own quote the model never closed, then Greedy Capture.
    this.pos = startPos
    const rawValue =
      this.consumeUnterminatedString() ?? this.consumeGreedyString()
    // A comment the caller did not ask for is not skipped, and it does not vanish: it is now
    // part of the value. `comments` decides whether the parser reads one; this reports what the
    // alternative cost, so the caller can see it without diffing the value.
    if (this.swallowedComment(this.input.slice(startPos, this.pos)))
      this.readFlags.add('comment-in-value')

    // A Schema that says what kind of value belongs here is the authority on it, and
    // coercion applies that. Only where the Schema is silent does the token's own dialect get
    // read: `note: None` under `type: 'string'` stays the word, because the Schema said string.
    let literal = RepairParser.guidesScalar(currentSchema)
      ? undefined
      : this.dialectLiteral(rawValue)
    // A Schema that lists the allowed values is the authority, but when the token's own
    // dialect names one of them the reading agrees with the Schema and applies: `{ c: None }`
    // under `const: null` is null, not the word. `{ e: None }` under `enum: ['None', 'x']` is
    // the word, because that is what the Schema allowed.
    if (!literal && currentSchema) {
      const candidate = this.dialectLiteral(rawValue)
      if (candidate && RepairParser.allows(currentSchema, candidate.value))
        literal = candidate
    }
    if (literal) {
      this.readFlags.add('non-json-literal')
      return literal.value
    }

    if (this.options.coerceTypes && currentSchema) {
      return this.coerceValue(rawValue, currentSchema)
    }

    return rawValue
  }

  /** Whether the Schema's own listed values include `value`. */
  private static allows(schema: any, value: any): boolean {
    if (schema.enum) return schema.enum.some((v: any) => v === value)
    if ('const' in schema) return schema.const === value
    return false
  }

  /** Whether the Schema says what kind of value belongs at this path. */
  private static guidesScalar(schema: any): boolean {
    if (!schema) return false
    return (
      schema.type !== undefined ||
      schema.enum !== undefined ||
      schema.const !== undefined
    )
  }

  /**
   * The literal a bare token stands for in one of the dialects `RepairOptions.literals`
   * allows, or `undefined` when the token is ordinary text. Exact match only: `None-ish` and
   * `True story` are text, and a token that carries any of it cannot be a literal.
   */
  private dialectLiteral(raw: string): { value: any } | undefined {
    if (
      this.literalDialects.includes('python') &&
      RepairParser.PYTHON_LITERALS.has(raw)
    )
      return { value: RepairParser.PYTHON_LITERALS.get(raw) }
    if (
      this.literalDialects.includes('js') &&
      RepairParser.JS_LITERALS.has(raw)
    )
      return { value: RepairParser.JS_LITERALS.get(raw) }
    return undefined
  }

  private static readonly PYTHON_LITERALS = new Map<string, any>([
    ['True', true],
    ['False', false],
    ['None', null],
  ])

  private static readonly JS_LITERALS = new Map<string, any>([
    ['undefined', null],
  ])

  /**
   * A value that begins with a `"` the model never closed -
   * `{"t": "The "Best" Paper", "y": 2020}`. Each later quote is a candidate for where the
   * value meant to end, and it is one only if a member follows it. With `'declared'` that
   * member also has to be one the Schema names at this level, which is the difference between
   * knowing the boundary and guessing it.
   *
   * @returns the content of the value, or `undefined` when no candidate is confirmed (in
   * which case greedy capture reads it, as it always did).
   */
  private consumeUnterminatedString(): string | undefined {
    const mode = this.options.unescapedQuotes ?? 'keep'
    if (mode === 'keep' || this.peek() !== '"') return undefined
    const requireDeclared = mode === 'declared'

    for (let at = this.pos + 1; at < this.input.length; at++) {
      if (this.input[at] === '\\') {
        at++ // an escaped character is content, whatever it is
        continue
      }
      if (this.input[at] !== '"' || !this.closesValueAt(at, requireDeclared))
        continue

      this.next() // the opening quote
      let content = ''
      while (this.pos < at) {
        content +=
          this.peek() === '\\' && this.pos + 1 < at
            ? this.consumeEscape()
            : this.next()
      }
      this.next() // the quote that closed it
      this.readFlags.add('unescaped-quote-inferred')
      return content
    }
    return undefined
  }

  /**
   * Whether the quote at `quoteAt` ends the value: a member separator, a closing bracket or
   * the end of the document has to follow it - and under `'declared'`, the member has to be a
   * key the Schema declares.
   */
  private closesValueAt(quoteAt: number, requireDeclared: boolean): boolean {
    const savedPos = this.pos
    this.pos = quoteAt + 1
    const closes = this.isAtDelimiter('structural')
    this.pos = savedPos
    if (!closes) return false
    if (!requireDeclared) return true

    const after = this.nextMemberPos(quoteAt + 1)
    // The container ending is confirmation enough: the Schema already said what level this is.
    if (after >= this.input.length) return true
    if (this.input[after] === '}' || this.input[after] === ']') return true

    const parent = this.pathStack.slice(0, -1)
    const key = this.matchKey(after + (this.input[after] === ',' ? 1 : 0))
    return key !== null && this.walker.matchProperty(parent, key) !== null
  }

  /**
   * Skips whitespace and, where a member is expected, the comments
   * {@link RepairOptions.comments} allows. A comment is only ever recognised at a member
   * position - never after a `:` and never inside a bare token - which is what keeps
   * `issue: #123` and `url: https://x.com/a` intact at every setting.
   */
  private skipMemberGap(): void {
    this.skipWhitespace()
    if (this.commentStyles.length === 0) return
    let skipped = false
    while (this.skipOneComment()) {
      skipped = true
      this.skipWhitespace()
    }
    if (skipped) this.readFlags.add('comment-skipped')
  }

  /** Consumes one comment at the current position, when an allowed style matches one. */
  private skipOneComment(): boolean {
    const pair = this.input.slice(this.pos, this.pos + 2)
    if (pair === '/*' && this.commentStyles.includes('block')) {
      // An unterminated block comment stays text: guessing where it was meant to end would
      // decide the value on the model's behalf.
      const end = this.input.indexOf('*/', this.pos + 2)
      if (end === -1) return false
      this.pos = end + 2
      return true
    }
    if (pair === '//' && this.commentStyles.includes('line'))
      return this.skipToLineEnd()
    if (pair[0] === '#' && this.commentStyles.includes('hash'))
      return this.skipToLineEnd()
    return false
  }

  /**
   * Characters a comment can follow at a member gap: the start of a container, a separator, or
   * whitespace. Anything else - the `:` of `issue: #123`, the `:` of `https://x` - is a value
   * position, where the text belongs to the model and a comment is never read.
   */
  private static readonly COMMENT_GAP = /[\s{[,]/

  /**
   * Whether the text a capture took in hides a comment in a style the caller did not ask for.
   *
   * Quoted runs are skipped (so `"#ff0000"` is a color), a marker glued to a token is skipped
   * (so `https://x.com/a` is a URL), and a marker that starts the capture is skipped (so
   * `issue: #123` is an issue number) - the three positions where the parser never reads a
   * comment, at any setting.
   */
  private swallowedComment(captured: string): boolean {
    let quote: string | null = null
    let escaped = false
    for (let at = 0; at < captured.length; at++) {
      const char = captured[at]
      if (quote) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === quote) quote = null
        continue
      }
      if (char === '"' || char === "'") {
        quote = char
        continue
      }
      if (at === 0 || !RepairParser.COMMENT_GAP.test(captured[at - 1])) continue
      const style =
        char === '#'
          ? 'hash'
          : char === '/' && captured[at + 1] === '/'
            ? 'line'
            : char === '/' && captured[at + 1] === '*'
              ? 'block'
              : null
      if (style !== null && !this.commentStyles.includes(style)) return true
    }
    return false
  }

  /**
   * Where the next token begins, looking past whitespace and (where a member gap is allowed)
   * past the comments that were asked for. Does not move the parser.
   */
  private nextMemberPos(startPos: number): number {
    const savedPos = this.pos
    this.pos = startPos
    this.skipMemberGap()
    const at = this.pos
    this.pos = savedPos
    return at
  }

  /**
   * Where the token after a run of member separators begins, looking past each separator and
   * the gap behind it. Does not move the parser.
   *
   * The boundary question is asked of the separator, not of one character: a run carries no
   * more meaning than one comma, and asking it one comma at a time makes every comma but the
   * last one look like content.
   */
  private endOfSeparatorRun(startPos: number): number {
    let at = startPos
    for (;;) {
      const next = this.nextMemberPos(at)
      if (this.input[next] !== ',') return next
      at = next + 1
    }
  }

  /** Consumes to (not including) the next newline, or to the end of the input. */
  private skipToLineEnd(): boolean {
    const newline = this.input.indexOf('\n', this.pos)
    this.pos = newline === -1 ? this.input.length : newline
    return true
  }

  /**
   * Attempts a strict JSON scalar parse (string / number / boolean / null) at the current
   * position and rewinds when the token is not followed by a boundary.
   *
   * The boundary test runs in `'structural'` mode: a cleanly parsed value is trusted, so
   * anything that looks like the next key is treated as structure and the successful parse
   * is never discarded in favour of greedy capture. This is what guarantees that valid JSON
   * always parses exactly like `JSON.parse`.
   */
  private tryConsumeStrictValue(char: string): {
    ok: boolean
    value: any
    raw?: string
  } {
    const startPos = this.pos

    let parse: (() => any) | null = null
    if (char === '"' || char === "'") {
      parse = () => this.consumeString()
    } else if (this.isDigit(char) || char === '-' || char === '+') {
      parse = () => this.consumeNumber()
    } else if (char === 't' || char === 'f' || char === 'n') {
      parse = () => (char === 'n' ? this.consumeNull() : this.consumeBoolean())
    }
    if (!parse) return { ok: false, value: undefined }

    try {
      const value = parse()
      const raw = this.input.slice(startPos, this.pos)
      // A comment may sit between a completed value and the member separator after it.
      this.skipMemberGap()
      // A string that ran to the end of the input without its closing quote is a value that
      // was cut off: a comma inside it belongs to the value, and no key follows it.
      const terminated =
        (char !== '"' && char !== "'") || RepairParser.closesString(raw)
      if (
        this.isAtDelimiter('structural', terminated) ||
        this.pos >= this.input.length
      ) {
        return { ok: true, value, raw }
      }
    } catch (e) {
      // Malformed token: fall back to greedy capture.
    }

    this.pos = startPos
    return { ok: false, value: undefined }
  }

  /**
   * How deep a document the parser reads. The host stack overflows somewhere around 2,500
   * levels of this recursion; 1,000 leaves room for the validator and the scorer, which walk
   * the same structure, and is far past any document a model writes.
   */
  private static readonly MAX_NESTING = 1000

  /**
   * Whether the Schema describes an object at the current path.
   *
   * `SchemaWalker` navigates on `type === 'object' || properties || patternProperties`, so
   * implicit-object detection has to use the same rule: a level that declares `properties`
   * or key shapes (or a `type: ['object', ...]` union) is an object even when it never spells
   * out `type`.
   */
  private static declaresObject(schema: any): boolean {
    if (!schema) return false
    if (Array.isArray(schema.type)) return schema.type.includes('object')
    return (
      schema.type === 'object' ||
      !!schema.properties ||
      !!schema.patternProperties
    )
  }

  /**
   * Parses a JSON object, handling both standard and implicit (no braces) structures.
   */
  private consumeObject(): any {
    const obj: any = {}
    const hasBraces = this.peek() === '{'
    if (hasBraces) this.consumeChar('{')
    this.skipMemberGap()

    while (this.pos < this.input.length && this.peek() !== '}') {
      this.skipMemberGap()
      // A key the output never finished: the fragment is dropped and named, and the object
      // closes as usual. Dropping only the fragment (rather than stopping the whole parse)
      // lets a sibling record written after the closing brace still be read.
      const tail = this.danglingTail()
      if (tail) {
        this.dropped.push(tail.text)
        this.readFlags.add('dangling-dropped')
        this.pos = tail.end
        break
      }
      const lastPos = this.pos
      if (
        !hasBraces &&
        (this.peek() === ']' ||
          (this.peek() === ',' &&
            !this.isLookingAtKey(this.pathStack.slice(0, -1), this.pos + 1)))
      ) {
        break
      }

      const key = this.consumeKey(this.pathStack)
      if (key === null) break

      // Map the incoming key onto the name declared by the Schema when `keyMatching`
      // allows it. The canonical name is what ends up in the output and in the path used
      // for nested Schema lookups, so coercion of nested values keeps working.
      // At this point `pathStack` is exactly the parent path: the current key is only
      // pushed once its value is being parsed.
      const parentPath = [...this.pathStack]
      const property = this.walker.matchProperty(parentPath, key) ?? key

      // Handle duplicate keys in implicit objects within an array context
      if (!hasBraces && Object.prototype.hasOwnProperty.call(obj, property)) {
        this.pos = lastPos
        break
      }

      this.skipWhitespace()
      if (this.peek() === ':') this.consumeChar(':')

      this.pathStack.push(property)
      const valueStart = this.pos
      try {
        const val = this.consumeValue()
        if (this.pos !== lastPos || (val !== undefined && val !== '')) {
          if (this.walker.allowsProperty(parentPath, property)) {
            RepairParser.setOwn(obj, property, val)
            // Nothing but separators between the colon and wherever the value stopped means the
            // model named this field and gave it no value. What shape that takes is the
            // caller's call, so the member is written as parsed and recorded for the decision
            // to be settled later - see {@link EmptyMember}.
            if (this.input.slice(valueStart, this.pos).trim() === '')
              this.emptyList.push({
                path: parentPath,
                key: property,
                created: val !== undefined,
              })
          } else {
            // The level's `additionalProperties` forbids keys it does not declare, so the
            // member does not belong in the answer. Dropping it is what makes the value fit
            // the Schema; its text is listed and flagged, so the key is gone but not quietly.
            this.dropped.push(this.input.slice(lastPos, this.pos).trim())
            this.readFlags.add('undeclared-keys-dropped')
          }
        }
      } finally {
        this.pathStack.pop()
      }

      this.skipMemberGap()
      if (this.peek() === ',') {
        // Whether a member follows the comma is judged past the gap: a comment written after
        // the comma is not the reason to stop reading a brace-less record.
        const after = this.nextMemberPos(this.pos + 1)
        const nextIsKey = this.isLookingAtKey(this.pathStack, after)
        if (nextIsKey || (hasBraces && this.input[after] === '}')) {
          this.consumeChar(',')
          this.skipMemberGap()
        } else if (!hasBraces) {
          break
        } else {
          this.consumeChar(',')
          this.skipMemberGap()
        }
      } else if (this.peek() !== '}' && this.isLookingAtKey(this.pathStack)) {
        this.skipWhitespace()
      }

      if (this.pos === lastPos) break
    }
    if (hasBraces && this.peek() === '}') this.consumeChar('}')
    return obj
  }

  /**
   * Assigns an own enumerable property without going through setters.
   *
   * `obj[key] = value` with a key such as `__proto__` rewrites the prototype of the result
   * instead of storing a value (`JSON.parse` keeps it as a plain data property), which both
   * loses the key and leaks inherited properties into the repaired document.
   */
  private static setOwn(target: any, key: string, value: any): void {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }

  /**
   * Whether the Schema describes an array at the current path.
   *
   * `items` alone counts: `SchemaWalker` navigates children on `type === 'array' || items`,
   * so an implicit list has to be recognised under the same rule.
   */
  private static declaresArray(schema: any): boolean {
    if (!schema) return false
    if (Array.isArray(schema.type)) return schema.type.includes('array')
    return schema.type === 'array' || !!schema.items
  }

  /**
   * Parses a JSON array.
   *
   * @param implicit - True when the document has no opening bracket and the list is implied
   * by the Schema: successive records are read as items until the input runs out.
   */
  private consumeArray(implicit = false): any[] {
    const arr: any[] = []
    if (!implicit) this.consumeChar('[')
    this.skipMemberGap()

    while (this.pos < this.input.length) {
      this.skipMemberGap()
      // A closing bracket does not end the list when the Schema expects records and the
      // document keeps writing them: `[{"first": "Noah"}] {"first": "Ada"}` is one list of
      // two items, which is how the "array of objects" shape usually breaks.
      if (this.peek() === ']') {
        this.consumeChar(']')
        this.skipWhitespace()
        if (!this.startsAnotherRecord()) break
        continue
      }
      if (this.peek() === '}') break
      const lastPos = this.pos
      const listPath = [...this.pathStack]
      const at = arr.length
      this.pathStack.push(at)
      let filled = false
      try {
        const val = this.consumeValue()
        if (this.pos !== lastPos) {
          arr.push(val)
          filled = true
        } else if (this.peek() === ',') {
          // The separator said an element belongs here and the text gave it nothing. Whether a
          // cursor moved is not the same question as whether an element exists, and reading it
          // as if it were collapsed the list: every element behind the gap moved down an index,
          // and nothing was reported. The position is the information, so it is created here -
          // the shape that goes in it is settled with the rest of the answer. `null` holds it
          // meanwhile: an element has no captured text to keep the way a member does, and `''`
          // would be indistinguishable from one the model wrote (issue #4).
          this.emptyList.push({ path: listPath, key: at, created: true })
          arr.push(null)
          filled = true
        }
      } finally {
        this.pathStack.pop()
      }
      this.skipMemberGap()
      if (this.peek() === ',') {
        this.consumeChar(',')
        this.skipMemberGap()
      }
      // Neither an element nor the separator in front of the next one was read: the list has
      // stopped making sense.
      if (!filled && this.pos === lastPos) break
    }
    return arr
  }

  /**
   * Whether the Schema expects records as items and the text right here begins one. Used to
   * decide whether a list continues after its bracket closed.
   *
   * Deliberately narrow: a bare key continues the list only when the items Schema declares
   * it, so the next property of the enclosing object (`[{...}] "title": "x"`) is not
   * mistaken for another item.
   */
  private startsAnotherRecord(): boolean {
    const itemsPath: JSONPath = [...this.pathStack, 0]
    const itemsSchema = this.walker.getSchemaForPath(itemsPath)
    if (!itemsSchema) return false
    if (itemsSchema.type !== 'object' && !itemsSchema.properties) return false
    if (this.peek() === '{') return true
    const declared = this.matchDeclaredKey(this.pos, itemsPath)
    if (declared) return true
    const key = this.matchKey(this.pos)
    return key !== null && this.walker.matchProperty(itemsPath, key) !== null
  }

  /**
   * Consumes a property key, handling both quoted and unquoted keys.
   *
   * A quoted key keeps its exact content, including whitespace and punctuation
   * (`"Official language"`); a bare key stops at quote characters so that a malformed
   * document can never produce keys such as `language"`.
   *
   * A bare key that the Schema declares verbatim at `path` wins over the token scan, so a
   * multi-word declaration (`Official language`) is read as one key even when the document
   * left it unquoted (see {@link RepairParser.matchDeclaredKey}).
   *
   * @param path - The parent path the key belongs to; `pathStack` (the key is pushed later).
   * @returns the key, or `null` when no key is present at all (an empty quoted key `""`
   * is a valid key and returns the empty string).
   */
  private consumeKey(path: JSONPath = this.pathStack): string | null {
    this.skipWhitespace()
    if (this.pos >= this.input.length) return null
    if (this.peek() === '"' || this.peek() === "'") return this.consumeString()
    // A bare token may not begin with a structural character: `[{...}] {...}` inside an
    // implicit object is a record, not a key called `{`.
    if (this.peek() === '{' || this.peek() === '[') return null

    const declared = this.matchDeclaredKey(this.pos, path)
    if (declared) {
      this.pos += declared.length
      return declared.key
    }

    let key = ''
    while (
      this.pos < this.input.length &&
      !this.isWhitespace(this.peek()) &&
      this.peek() !== ':' &&
      this.peek() !== ',' &&
      this.peek() !== '}' &&
      this.peek() !== ']' &&
      this.peek() !== '"' &&
      this.peek() !== "'"
    ) {
      key += this.next()
    }
    return key
  }

  /**
   * Captures content greedily until it encounters a delimiter that marks the start of the
   * next property or the end of a structure. This is the fallback used when the strict JSON
   * path failed, so the boundary test runs in `'greedy'` mode: when the Schema declares
   * property names for this level, capture stops only at a declared key (see
   * {@link RepairParser.isBoundaryAhead}).
   *
   * It also tracks balanced delimiters (parentheses, brackets, braces) and quotes, so that
   * structural markers inside DSL-like strings (e.g. `@weather(location="SH, CN")`) stay
   * part of the captured value, and implements the "Parity Rule" for quote stripping.
   */
  private consumeGreedyString(): string {
    let content = ''
    const stack: string[] = [] // Tracks nesting of (, [, {
    let inQuote = false
    let quoteChar = ''

    while (this.pos < this.input.length) {
      const char = this.peek()

      // Top-level structural delimiters (comma, closing brace/bracket, or next key)
      // always break greedy capture if we are NOT inside a nested structure (stack is empty).
      // This prioritization handles cases with broken/unescaped quotes by ensuring
      // we stop at valid JSON boundaries. Inside a quoted run a comma is part of the text,
      // and "the key after it was never finished" is not a reading available there.
      if (stack.length === 0 && this.isAtDelimiter('greedy', !inQuote)) {
        break
      }

      if (!inQuote) {
        if (char === '"' || char === "'") {
          inQuote = true
          quoteChar = char
        } else if (char === '(' || char === '[' || char === '{') {
          stack.push(char)
        } else if (char === ')' || char === ']' || char === '}') {
          const top = stack[stack.length - 1]
          // Pop the stack only if delimiters are correctly balanced.
          if (
            (char === ')' && top === '(') ||
            (char === ']' && top === '[') ||
            (char === '}' && top === '{')
          ) {
            stack.pop()
          }
        }
      } else {
        // Inside a quote, we only look for the matching closing quote,
        // while respecting backslash escapes.
        if (char === quoteChar) {
          let backslashes = 0
          let p = this.pos - 1
          while (p >= 0 && this.input[p] === '\\') {
            backslashes++
            p--
          }
          // If the quote is not escaped (even number of backslashes before it), close the state.
          if (backslashes % 2 === 0) {
            inQuote = false
          }
        }
      }
      content += this.next()
    }

    let result = content.trim()

    // Parity Rule implementation
    if (result.length >= 2) {
      const first = result[0]
      const last = result[result.length - 1]
      if ((first === '"' || first === "'") && first === last) {
        const middle = result.slice(1, -1)
        let internalQuoteCount = 0
        for (let i = 0; i < middle.length; i++) {
          if (middle[i] === first && (i === 0 || middle[i - 1] !== '\\')) {
            internalQuoteCount++
          }
        }
        if (internalQuoteCount % 2 === 1 || internalQuoteCount === 0) {
          return middle
        }
      }
    }

    return result
  }

  /**
   * Characters that make the text before a candidate key part of a longer word.
   */
  private static readonly WORD_CHAR = /[\p{L}\p{N}_]/u

  /**
   * Compiled "declared key literally here" patterns, shared across instances.
   * Keyed by `foldCase` + name because the `i` flag follows the `case` form of `keyMatching`,
   * and bounded: the names come from the Schema in play, and a long-lived process sees many of
   * them.
   */
  private static readonly declaredKeyPatterns = new BoundedCache<
    string,
    RegExp
  >(PATTERN_CACHE_MAX)

  /**
   * Memo of the last path the multi-word declarations were collected for.
   * Greedy capture probes every character of a value while the path stays the same, so this
   * avoids re-walking the Schema (and re-keying a Map) thousands of times per document.
   */
  private cachedPath: JSONPath | null = null
  private cachedDeclaredKeys: { name: string; pattern: RegExp }[] = []

  /**
   * The property names declared at `path` that contain whitespace, with a pattern that matches
   * them literally: the name escaped, internal whitespace runs relaxed to `\s+`, and a `:`
   * required after it. Single-word names are deliberately excluded - the generic key-shaped
   * regex of {@link RepairParser.matchKey} already covers them. The alternative spellings a
   * caller declares through `keyMatching.aliases` are included: for this scanner they are just
   * as multi-word as the name they stand for.
   *
   * The forms in force come from the walker, not from this parser's options: `keyMatching`
   * belongs to the Schema, and a caller who hands one walker to many `jsonRepair()` calls has
   * stated it there. Reading it twice, once per place, is what lets one key in a document match
   * while the next one does not.
   */
  private declaredMultiWordKeys(
    path: JSONPath
  ): { name: string; pattern: RegExp }[] {
    if (
      this.cachedPath &&
      this.cachedPath.length === path.length &&
      this.cachedPath.every((segment, i) => segment === path[i])
    ) {
      return this.cachedDeclaredKeys
    }

    const match = this.walker.keyMatching
    const declared = this.walker.declaredPropertyNames(path)
    const names = [
      ...declared,
      ...Object.entries(match.aliases)
        .filter(([canonical]) => declared.includes(canonical))
        .flatMap(([, spellings]) => spellings),
    ]
    const list = names
      .filter((name) => /\s/.test(name.trim()))
      .map((name) => {
        const patternKey = `${match.foldCase ? 'i' : ''}:${name}`
        const pattern = RepairParser.declaredKeyPatterns.compute(
          patternKey,
          () => {
            const body = name
              .trim()
              .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
              .replace(/\s+/g, '\\s+')
            return new RegExp(`^${body}(?=\\s*:)`, match.foldCase ? 'i' : '')
          }
        )
        return { name, pattern }
      })
      .sort((a, b) => b.name.length - a.name.length)

    this.cachedPath = [...path]
    this.cachedDeclaredKeys = list
    return list
  }

  /**
   * Matches a Schema-declared property name that contains whitespace at `startPos`, literally
   * (case as declared, unless the `case` form of `keyMatching` folds it).
   *
   * The generic key scanner cannot help here: its bare-key branch excludes whitespace, so an
   * unquoted `Official language:` in the document is never seen as one key. Declaring the name
   * in the Schema supplies the missing information, and this method turns it into both a
   * breakpoint for greedy capture and a readable key. A candidate glued to a longer word
   * (`de-factoOfficial language:`) is rejected, so the breakpoint stays anchored on real keys.
   *
   * @returns the declared name and the amount of text it covers, or `null`.
   */
  private matchDeclaredKey(
    startPos: number,
    path: JSONPath = this.pathStack
  ): { key: string; length: number } | null {
    let start = startPos
    while (start < this.input.length && this.isWhitespace(this.input[start]))
      start++
    if (start > 0 && RepairParser.WORD_CHAR.test(this.input[start - 1]))
      return null

    const candidates = this.declaredMultiWordKeys(path)
    if (candidates.length === 0) return null

    const remaining = this.input.slice(start)
    let best: { key: string; length: number } | null = null
    for (const { name, pattern } of candidates) {
      const match = remaining.match(pattern)
      if (match && (!best || match[0].length > best.length)) {
        best = { key: name, length: match[0].length }
      }
    }
    return best
  }

  /**
   * Probes whether the current position marks a structural delimiter (end or next property).
   */
  private isAtDelimiter(
    mode: 'structural' | 'greedy' = 'greedy',
    allowDanglingTail = true
  ): boolean {
    if (this.pos >= this.input.length) return true
    const char = this.peek()
    if (char === '}' || char === ']') return true

    const currentIsArray =
      typeof this.pathStack[this.pathStack.length - 1] === 'number'

    if (char === ',') {
      if (currentIsArray) return true
      // What follows the separator decides, and a run of separators is one separator: asked
      // about the comma alone, the first comma of `{ V: ,, }` is answered by another comma,
      // which is not a key - so the separator ended up inside the value (issue #5). And
      // "follows" means past the gap: with `comments` on, a comment written after the comma is
      // not part of the text in front of it.
      const after = this.endOfSeparatorRun(this.pos)
      const remaining = this.input.slice(after)
      if (/^[}\]]/.test(remaining)) return true
      // A comma that closes the last entry of an implicit (brace-less) object ends the
      // document, so it is a delimiter and not part of the text in front of it. Without
      // this a stray trailing comma discards an otherwise clean parse (turning `12` into
      // the captured text `'12'`) and, when it is glued to the value, gets captured with it.
      if (remaining.trimEnd() === '') return true
      // A key that never got its colon is neither the next entry nor part of the value in
      // front of the comma: the document stopped there, and the value keeps its own text.
      if (allowDanglingTail && this.isDanglingTail(after)) return true
      return this.isBoundaryAhead(after, mode)
    }

    if (this.isBoundaryAhead(this.pos, mode)) return true

    if (this.isWhitespace(char)) {
      const savedPos = this.pos
      this.skipMemberGap()
      const nextChar = this.peek()
      const isDelim =
        nextChar === '}' ||
        nextChar === ']' ||
        nextChar === ',' ||
        this.isBoundaryAhead(this.pos, mode)
      this.pos = savedPos
      return isDelim
    }
    return false
  }

  /**
   * Checks if the upcoming text looks like a property key defined in the Schema at the given path.
   */
  private isLookingAtKey(path: JSONPath, startPos: number = this.pos): boolean {
    if (this.matchDeclaredKey(startPos, path) !== null) return true
    const key = this.matchKey(startPos)
    return key !== null && this.walker.isValidProperty(path, key)
  }

  /**
   * Matches a property key at `startPos`, including quoted keys that contain
   * whitespace/commas/colons (`"Official language":`), and returns the decoded key.
   */
  private matchKey(startPos: number = this.pos): string | null {
    // A name glued to a longer word is not a name: without this guard a token longer than
    // KEY_PROBE_MAX would be read as a key from its last KEY_PROBE_MAX characters.
    if (startPos > 0 && RepairParser.WORD_CHAR.test(this.input[startPos - 1]))
      return null
    const remaining = this.input.slice(startPos)
    const match = remaining.match(KEY_PATTERN)
    if (!match) return null
    const quoted = match[1] !== undefined || match[2] !== undefined
    let key = match[1] ?? match[2] ?? match[3]
    if (quoted) key = key.replace(/\\(["'\\])/g, '$1')
    return key
  }

  /**
   * Whether the text here is a key that never got its colon or value: `{"a": 1, "b`.
   * Closing brackets may follow the name, because a model can close the container and still
   * leave the key hanging - and what follows the brackets may be the next record, since two
   * records joined into one document are read by the same parser. Off with
   * {@link RepairOptions.dangling}.
   */
  private static readonly DANGLING_TAIL = new RegExp(
    String.raw`^\s*("(?:\\.|[^"\\]){0,${KEY_PROBE_MAX}}"?|'(?:\\.|[^'\\]){0,${KEY_PROBE_MAX}}'?|[^\s"',:{}\[\]]{1,${KEY_PROBE_MAX}})\s*[}\]]*\s*(?:\{|\[|$)`
  )

  private danglingTail(
    startPos: number = this.pos
  ): { text: string; end: number } | undefined {
    if (this.options.dangling === false) return undefined
    const rest = this.input.slice(startPos)
    const tail = RepairParser.DANGLING_TAIL.exec(rest)
    if (!tail) return undefined
    const token = tail[1]
    // A bare number after a comma continues the value in front of it - `{ Population: 12,000 }`
    // is one text, not a field and a key the model forgot to finish.
    if (!(token[0] === '"' || token[0] === "'" || !/^[\d.+-]+$/.test(token)))
      return undefined
    // The token is the fragment. Its closing brackets belong to the document and stay.
    return { text: token, end: startPos + tail.index + token.length }
  }

  /** Whether the text here is a key the output never finished. */
  private isDanglingTail(startPos: number = this.pos): boolean {
    return this.danglingTail(startPos) !== undefined
  }

  /** Whether `raw` is a string literal that closed itself (ran to input end: it did not). */
  private static closesString(raw: string): boolean {
    const quote = raw[0]
    if (raw.length < 2 || raw[raw.length - 1] !== quote) return false
    let backslashes = 0
    for (let i = raw.length - 2; i >= 0 && raw[i] === '\\'; i--) backslashes++
    return backslashes % 2 === 0
  }

  /** A token followed by a colon and then a path separator - a scheme or a path, not a key. */
  private static readonly PATH_NOT_KEY = /^\s*[^\s"',:{}\[\]]+:[/\\]/

  /**
   * Is a property boundary (a key followed by ':') ahead of `startPos`?
   *
   * - 'structural': trust any key-shaped token. Used right after a value was parsed by the
   *   strict JSON path, so a successful parse is never thrown away.
   * - 'greedy': when the Schema declares property names at this level, stop only at a
   *   declared key; otherwise text that merely looks like `"foo bar":` would cut the value.
   *
   * A whitespace-containing name declared by the Schema is always a breakpoint, quoted or not,
   * because it can only be recognised literally (see {@link RepairParser.matchDeclaredKey});
   * in greedy mode other keys count as breakpoints through `keyMatching`, so a declared key
   * written as `user_name` still breaks a value when the Schema declares `userName`.
   */
  private isBoundaryAhead(
    startPos: number,
    mode: 'structural' | 'greedy'
  ): boolean {
    const parent = this.pathStack.slice(0, -1)
    if (this.matchDeclaredKey(startPos, parent) !== null) return true

    const key = this.matchKey(startPos)
    if (key === null) return false
    // A bare `word:` is key-shaped, but a URL scheme or a Windows path is not a key:
    // `url: https://x.com/a` holds one value, and reading `https` as a key cuts it in half.
    // A key the Schema declares still wins, above.
    if (RepairParser.PATH_NOT_KEY.test(this.input.slice(startPos))) return false
    if (mode === 'structural') return true
    if (this.options.stringCaptureStrategy === 'conservative') return true
    if (this.walker.hasDeclaredProperties(parent)) {
      // A key the level describes by shape is as much an anchor as one it names.
      return (
        this.walker.matchProperty(parent, key) !== null ||
        this.walker.patternSchemaFor(parent, key) !== undefined
      )
    }
    return this.walker.isValidProperty(parent, key)
  }

  /**
   * Performs type coercion and semantic repair based on the Schema.
   * Handles fuzzy enum matching, noisy number extraction, and boolean variants.
   *
   * @param raw - The exact text the strict JSON path consumed for `val`, when it came from
   * there. Coercing to `string` uses it so that `{ zip: 01234 }` yields `'01234'`.
   */
  private coerceValue(val: any, schema: any, raw?: string): any {
    const types = Array.isArray(schema.type)
      ? schema.type
      : schema.type
        ? [schema.type]
        : []
    const strVal = String(val).trim()

    // 1. Enum matching: the model spelled a listed entry its own way (`Processing!` for
    // 'processing'). Only text says something in that way - matching the printout of a listed
    // entry would turn the string "[object Object]" into the object the Schema names, which is
    // inventing a value rather than reading one.
    if (schema.enum) {
      const spelled = RepairParser.enumSpelling(val)
      if (spelled !== null) {
        for (const enumItem of schema.enum) {
          if (RepairParser.enumSpelling(enumItem) === spelled) return enumItem
        }
      }
    }

    const actualType = val === null ? 'null' : typeof val
    if (types.length > 0 && types.includes(actualType)) {
      return val
    }

    // 2. String conversion: a declared `string` is how a caller protects a value that only
    // looks numeric (IDs, zip codes, phone numbers), so the text from the document is
    // reused rather than the number it parsed to. `null` and structures are left alone:
    // "null" and "[object Object]" are never what the caller meant.
    if (types.includes('string')) {
      if (val === null || typeof val === 'object') return val
      if (typeof val === 'string') return val
      return raw !== undefined ? raw.trim() : String(val)
    }

    // 3. Number conversion (handles thousands separators and surrounding text)
    if (types.includes('number') || types.includes('integer')) {
      // Drop digit-grouping separators, then take the first well-formed numeric token.
      // Scanning for a token instead of trusting the first whitespace-separated chunk is
      // what makes text with punctuation around it work: `"Approx. 1,200.50 USD"` would
      // otherwise yield the stray `.` as its first chunk.
      const cleaned = strVal.replace(/(?<=\d)[,，](?=\d)/g, '')
      const match = cleaned.match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/)
      const n = match ? parseFloat(match[0]) : NaN
      if (!isNaN(n)) {
        if (match) this.reportNumberCoercion(cleaned, match)
        return types.includes('integer') ? Math.round(n) : n
      }
    }

    // 4. Boolean conversion (supports yes/no/on/off/1/0)
    if (types.includes('boolean')) {
      const lower = strVal.toLowerCase()
      const trueValues = [
        'true',
        'yes',
        'on',
        '1',
        'ok',
        '确定',
        '是',
        'y',
        't',
      ]
      const falseValues = ['false', 'no', 'off', '0', '取消', '否', 'n', 'f']
      if (trueValues.includes(lower)) return true
      if (falseValues.includes(lower)) return false
    }

    if (types.includes('null') && strVal.toLowerCase() === 'null') {
      return null
    }

    return val
  }

  /**
   * Reporting the text a number coercion gave up to keep the number in it.
   *
   * Giving up the unit is what makes `"约 1,200.50 元"` read as `1200.5`, and a unit is not a
   * loss. The same path is also where a sentence goes missing: greedy capture runs a value into
   * whatever follows it, so `age: 30\n\nHope this helps!}` hands the value `30\n\nHope this
   * helps!` and the coercion throws the sentence away with the rest - out of the value, out of
   * `flags` and out of `discarded`, which is how a repair that lost content reads as a perfect
   * parse (`errors: [] flags: [] discarded: []`).
   *
   * Both are flagged `coerced-text-dropped`. Only text that reads as a sentence rather than as
   * a qualifier is listed in `discarded`: that is what keeps `onDiscard: 'throw'` meaning "no
   * content went missing" rather than "the document held no units", which no caller writing
   * noisy numbers could use.
   *
   * @param written - the whole text this value was read from, digit-group separators relaxed.
   * @param taken - the numeric match the value keeps inside it.
   */
  private reportNumberCoercion(written: string, taken: RegExpMatchArray): void {
    const at = taken.index ?? 0
    const residual = (
      written.slice(0, at) + written.slice(at + taken[0].length)
    ).replace(RepairParser.COERCED_EDGE, '')
    if (residual === '') return
    this.readFlags.add('coerced-text-dropped')
    // Three words, or twenty characters without a space to count them by, is a sentence rather
    // than a qualifier: content the caller is owed.
    if (residual.split(/\s+/).length >= 3 || residual.length >= 20)
      this.dropped.push(residual)
  }

  /**
   * Text around a numeric token that is structure rather than content: whitespace, and the
   * member separator the parser crossed on its way into the value.
   */
  private static readonly COERCED_EDGE = /^[\s,]+|[\s,]+$/g

  /**
   * How a value is spelled when comparing it to an `enum` entry: lower case, separators gone,
   * so `Processing!` matches `'processing'` and `"user-name"` matches `userName`. `null` means
   * there is no spelling to compare - a structured entry, `null`, a boolean, or text that says
   * nothing once its punctuation is dropped. Only an exact match counts for those, and the
   * Schema decides through the reported errors.
   */
  private static enumSpelling(value: any): string | null {
    if (typeof value !== 'string' && typeof value !== 'number') return null
    const spelled = String(value)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    return spelled === '' ? null : spelled
  }

  /**
   * The single-character escapes JSON defines.
   */
  private static readonly ESCAPE_MAP: Record<string, string> = {
    '"': '"',
    '\\': '\\',
    '/': '/',
    b: '\b',
    f: '\f',
    n: '\n',
    r: '\r',
    t: '\t',
  }

  /**
   * Reads one escape sequence, backslash included.
   *
   * A valid JSON escape decodes exactly as `JSON.parse` decodes it, so a document that parses
   * cleanly never loses what it wrote. `\uXXXX` is decoded one code unit at a time, which makes
   * a surrogate pair come out as the astral character without extra handling - and leaves an
   * unpaired surrogate where `JSON.parse` leaves it.
   *
   * Past JSON, {@link RepairOptions.escapes} decides how far the trust in a backslash reaches:
   * - `'json5'` (default) reads `\xNN` as the character it names, and unwraps an escape of a
   *   character that never needs one (`"\$10"` -> `$10`), the way JSON5 does. Dropping the
   *   backslash of `\xNN` instead would leave the letters of the escape in the value
   *   (`"a\xa0b"` -> `axa0b`); dropping the one of `\U` is what turns a Windows path into
   *   `C:Usersme`. Both raise `invalid-escape`.
   * - `'json'` leaves everything JSON does not define as the document wrote it, backslash
   *   included.
   * - `'raw'` leaves every escape alone, so a backslash is content: paths, regular expressions
   *   and LaTeX survive whole, and `"a\nb"` is two characters rather than a newline.
   *
   * The backslash itself is structural in all three: it always keeps the character behind it
   * inside the string, so the mode cannot change where a value ends. An incomplete hex escape
   * decodes nothing and is left as written - `readHex` did not consume its digits.
   *
   * Decoding stops there: a decoded or literal NBSP, a zero-width character, a smart quote all
   * stay in the value. Rewriting those would change the model's content, not repair its syntax.
   */
  private consumeEscape(): string {
    const mode = this.options.escapes ?? 'json5'
    this.next() // the backslash
    if (this.pos >= this.input.length) return '\\'

    const char = this.next()
    const mapped = RepairParser.ESCAPE_MAP[char]
    // The hex digits the escape claims, 0 when it claims none: 'raw' reads no escapes at all,
    // and `\xNN` belongs to JSON5 rather than to JSON.
    const digits =
      mode === 'raw' || mapped !== undefined
        ? 0
        : char === 'u'
          ? 4
          : char === 'x' && mode === 'json5'
            ? 2
            : 0
    const hex = digits > 0 ? this.readHex(digits) : null

    // Strict JSON knows its own escapes and `\uXXXX` - nothing else, and an incomplete hex
    // escape decoded nothing. Whichever mode is set, a value that gained or lost a backslash is
    // reported.
    if (mapped === undefined && (hex === null || char !== 'u'))
      this.readFlags.add('invalid-escape')

    if (mode === 'raw') return `\\${char}`
    if (mapped !== undefined) return mapped
    if (hex !== null) return String.fromCharCode(hex)

    // An incomplete hex escape is left exactly as written: `readHex` did not consume its
    // digits, so dropping the backslash would lose a character for no reading at all. A real
    // identity escape is unwrapped under 'json5' the way JSON5 unwraps it, and kept under
    // 'json'.
    return digits === 0 && mode === 'json5' ? char : `\\${char}`
  }

  /**
   * Reads `count` hexadecimal digits, consuming them only when all `count` are digits, so an
   * incomplete escape leaves the rest of the text to the caller.
   */
  private readHex(count: number): number | null {
    let value = 0
    for (let i = 0; i < count; i++) {
      const digit = parseInt(this.input[this.pos + i], 16)
      if (Number.isNaN(digit)) return null
      value = value * 16 + digit
    }
    this.pos += count
    return value
  }

  /**
   * Consumes a standard JSON string.
   */
  private consumeString(): string {
    const quote = this.next()
    let str = ''
    while (this.pos < this.input.length && this.peek() !== quote) {
      if (this.peek() === '\\') {
        str += this.consumeEscape()
      } else {
        str += this.next()
      }
    }
    if (this.peek() === quote) this.next()
    return str
  }

  /**
   * Matches a JSON number literal at the current position.
   *
   * Scientific notation (`1e5`, `-2E2`) and a leading `+` are accepted; the match always
   * stops at the end of a well-formed literal so that leftovers such as `1.2.3` remain
   * available for greedy capture instead of being silently truncated.
   */
  private static readonly NUMBER_PATTERN =
    /^[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?/

  /**
   * Consumes a standard JSON number.
   */
  private consumeNumber(): number {
    const match = this.input.slice(this.pos).match(RepairParser.NUMBER_PATTERN)
    if (!match) return NaN
    this.pos += match[0].length
    return parseFloat(match[0])
  }

  /**
   * Consumes one of JSON's own literals - `true`, `false`, `null` - only when the whole token
   * is that word: the character after it has to end the token, not continue it.
   *
   * A bare `n` is the model's word, not `null`. Reading a prefix as the literal invents a missing
   * value where the document wrote text, and inventing `null` is the one mistake no caller
   * notices: it is exactly what a truncated answer usually looks like. {@link consumeValue}
   * falls back to greedy capture when nothing is consumed here, so the text comes back whole.
   *
   * @returns whether the token was the literal.
   */
  private consumeKeyword(word: string): boolean {
    const end = this.pos + word.length
    if (this.input.slice(this.pos, end) !== word) return false
    const after = this.input[end]
    if (after !== undefined && RepairParser.WORD_CHAR.test(after)) return false
    this.pos = end
    return true
  }

  /**
   * Consumes a standard JSON boolean.
   */
  private consumeBoolean(): boolean {
    if (this.consumeKeyword('true')) return true
    this.consumeKeyword('false')
    return false
  }

  /**
   * Consumes a standard JSON null.
   */
  private consumeNull(): null {
    this.consumeKeyword('null')
    return null
  }

  private peek() {
    return this.input[this.pos]
  }
  private next() {
    return this.input[this.pos++]
  }
  private consumeChar(c: string) {
    if (this.peek() === c) this.next()
  }
  private isWhitespace(c: string) {
    return /\s/.test(c)
  }
  private isDigit(c: string) {
    return /[0-9]/.test(c)
  }
  private skipWhitespace() {
    while (this.pos < this.input.length && this.isWhitespace(this.peek()))
      this.pos++
  }
}
