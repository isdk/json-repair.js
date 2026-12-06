/**
 * Options for the JSON repair process.
 */
export interface RepairOptions {
  /**
   * Which spellings of a declared property name the document may use.
   *
   * - `false` (default): Only an exactly declared key counts as a match.
   * - `true`: every form on - case- and separator-insensitive, so `user_name`, `userName`,
   *   `USER-NAME` and `user name` all resolve to the declared key.
   * - `KeyMatchSpec`: names the forms one by one (`{ forms: ['case'] }`), the separator
   *   characters, and the alternative names the Schema declares under another keyword
   *   (`aliases`) - a caller that owns its own key grammar passes that grammar here rather
   *   than inheriting this library's.
   * - `(key: string, properties: string[]) => string | undefined`: Custom mapping logic;
   *   it receives the incoming key and the declared names, and returns the name to use
   *   (or `undefined` to fall back to the incoming key).
   *
   * A match renames the key to the Schema's name in the output and makes nested Schema
   * lookups (and therefore type coercion) work for it.
   * It also decides where greedy capture stops: a selected form makes the variant of a declared
   * key (`user_name:` for `userName`) end the value in front of it.
   * When you reuse a `SchemaWalker`, pass this option to `SchemaWalker.create()`.
   */
  keyMatching?:
    | boolean
    | KeyMatchSpec
    | ((key: string, properties: string[]) => string | undefined)

  /**
   * Strategy for greedy string capture when the strict JSON path failed for a value.
   *
   * - `'aggressive'` (default): When the Schema declares property names for the current
   *   level, the captured value only ends at one of those declared keys. Text that merely
   *   looks like `"some words":` stays inside the value.
   * - `'conservative'`: Any text matching the `"key":` / `key:` pattern ends the value,
   *   which keeps the structure of the document at the cost of cutting values short.
   *
   * A whitespace-containing key the Schema declares is a breakpoint in both strategies even
   * when the document left it unquoted (`{ Capital: Berlin, Official language: Italian }`),
   * because it can only be recognised from the declaration.
   * Neither strategy affects values that were parsed by the strict JSON path; the
   * boundary rules described in the README apply to those unchanged.
   */
  stringCaptureStrategy?: 'conservative' | 'aggressive'

  /**
   * Whether to coerce values to the type the Schema declares. Enabled by default.
   *
   * - `true` (default): `"Approx. 1,200.50 USD"` becomes `1200.5`, `"yes"` becomes `true`,
   *   `"Processing!"` becomes the enum entry it fuzzy matches, `12` becomes `"12"` when the
   *   Schema says `type: 'string'`.
   * - `false`: values are returned exactly as they were parsed.
   *
   * Coercion needs the Schema of the property the value belongs to; a level that declares
   * no types is left alone.
   *
   * Coercing to a declared `string` reuses the text the document wrote, not the number it
   * parsed to, so a leading zero survives: `{ id: 01234 }` becomes `"01234"`.
   * `null` and structures (`{}` / `[]`) are never stringified - `"null"` and
   * `"[object Object]"` are not what a `type: 'string'` declaration asks for.
   *
   * A coercion that keeps part of a value and gives up the text around it says so:
   * `coerced-text-dropped`. A unit given up that way (`Approx. USD`) is the option doing its
   * job; text long enough to read as a sentence is listed in {@link RepairResult.discarded}
   * too, because greedy capture can run a value into prose the model wrote after it
   * (`age: 30\n\nHope this helps!}` -> `30`) and the sentence would otherwise leave no trace.
   */
  coerceTypes?: boolean

  /**
   * The JSON Schema keyword `additionalProperties`, given as the default for every level that
   * does not state it itself. One keyword, one rule: a Schema that writes
   * `additionalProperties: false` on a level needs no option for that level to obey it, and a
   * level that writes its own outranks the default here.
   *
   * - `true` (the default, and what JSON Schema assumes): keys the level does not declare are
   *   kept in the output.
   * - `false`: such keys are dropped, listed in {@link RepairResult.discarded} and flagged
   *   `undeclared-keys-dropped`, so the value fits the Schema without content going missing.
   * - a Schema (e.g. `{ type: 'string' }`): such keys are kept, and their values are coerced
   *   and validated against that Schema - the way to describe a free-form map (`labels`,
   *   `counts`) once instead of at every level.
   *
   * Dropping applies only at a level that declares `properties`. A level that declares none
   * (`type: 'object'` alone, or no Schema at all) is free-form: it has no "extra" keys, and
   * emptying it would destroy the answer rather than tighten it.
   */
  additionalProperties?: boolean | object

  /**
   * Where a quoted value ends when the model left one of its quotes unescaped -
   * `{"t": "The "Best" Paper", "y": 2020}`.
   *
   * - `'keep'` (default) - what the document spells, delimiters included:
   *   `t = '"The "Best" Paper"'`. Nothing is inferred, which is the rule the README section
   *   "How Property Boundaries Are Detected" describes.
   * - `'declared'` - the first quote after which a member the Schema declares begins:
   *   `t = 'The "Best" Paper'`. The Schema named that member, so the boundary is known rather
   *   than guessed - and where the Schema names nothing at that level, nothing is inferred
   *   either.
   * - `'lookahead'` - the same rule judged by the shape of the text alone, for documents with
   *   no Schema. It reads more, and guesses more.
   *
   * A document that `JSON.parse` accepts is never affected: the strict parse is tried first,
   * and only a quoted value it could not close comes here. Emits `unescaped-quote-inferred`.
   */
  unescapedQuotes?: 'keep' | 'declared' | 'lookahead'

  /**
   * Which comment styles are skipped, and only where a member is expected: between two
   * fields, after `{` or `[`, before a closing bracket, and after a completed value.
   *
   * Strict JSON has no comments, so this is off by default - skipping one consumes
   * characters, and only the caller knows which style its models write. Open the style you
   * actually see.
   *
   * - `'line'`  - `//` to the end of the line (JSONC, and most JavaScript-trained models).
   * - `'block'` - `/* ... *\/`, and only when it is closed: an unterminated `/*` stays text.
   * - `'hash'`  - `#` to the end of the line (Python-trained models).
   * - `true`    - all three. `false` or `[]` - none, which is the default.
   *
   * A style is never recognised inside a string or inside a bare token, so
   * `url: https://x.com/a`, `issue: #123` and `"#ff0000"` survive every setting. With the
   * default, a comment written between two fields ends up inside one of them; turning the
   * switch on is what prevents that. Emits `comment-skipped`.
   */
  comments?: boolean | CommentStyle[]

  /**
   * Which bare tokens (tokens with no quotes around them) are read as a literal of another
   * language.
   *
   * `ok: True` means `true`, not the word `True`: the token carries no quotes, so it is not a
   * string in any JSON dialect either - reading it as a literal is reading the model, while
   * turning it into `'True'` invents a value.
   *
   * - `'python'` - `True` -> `true`, `False` -> `false`, `None` -> `null`.
   * - `'js'`     - `undefined` -> `null`. `NaN` is left as the text it spells: no JSON number
   *   can carry it, so the reported errors point at the field instead of the parser inventing
   *   a value that cannot be serialised.
   * - `true`     - both dialects, which is the default. `false` or `[]` - neither: the token
   *   becomes the string it spells.
   *
   * A model trained on JavaScript does not write `None` and a Python-trained one rarely writes
   * `undefined`, so the list is how you say which of them can occur. It never applies to a
   * quoted `"True"` (always a string), never to a key, and never to a path whose Schema names
   * a type - there {@link coerceTypes} decides, and it already reads `True` as `true`.
   * Emits `non-json-literal`.
   */
  literals?: boolean | LiteralDialect[]

  /**
   * How much the parser trusts the backslashes a document writes.
   *
   * The three settings read as one axis - how far the document's escapes are escapes:
   *
   * - `'json5'` (default): JSON's own escapes decode, the JSON5-style `\xNN` decodes to the
   *   character it names, and an escape of a character that needs none is unwrapped
   *   (`"\$10"` -> `$10`, `"C:\Users"` -> `C:Users`) the way JSON5 reads one.
   * - `'json'`: only the escapes JSON defines decode. Anything else stays exactly as the
   *   document wrote it, backslash included (`"C:\Users"` -> `C:\Users`), so markdown and
   *   LaTeX punctuation keeps its backslashes and a path keeps its separators.
   * - `'raw'`: nothing decodes - a backslash is content. `"C:\temp"` is a path, not a tab,
   *   and `"\frac{a}{b}"` is a LaTeX command, not a form feed. The setting is honest about
   *   what it costs: it applies to escapes JSON defines too, so `"a\nb"` stays two characters
   *   and a value can no longer carry a newline. Use it when the values are paths, regular
   *   expressions or markup rather than prose.
   *
   * A backslash is structural in every setting: it always keeps the character behind it inside
   * the string, so a value is never cut where the model escaped something. An incomplete hex
   * escape (`\xg`, `\uZZ`) decodes nothing in every setting and stays as written.
   * Whichever is chosen, an escape strict JSON would reject is reported as `invalid-escape`.
   */
  escapes?: EscapeMode

  /**
   * Whether a key or separator the output was cut off at is dropped or kept.
   *
   * `{"a": 1, "b`: `true` (default) gives `{ a: 1 }`. `false` gives `{ a: '1, "b' }` - the
   * fragment written into a field that was already correct, which is exactly what this option
   * exists to prevent. Dropping is the default, and the dropped text is listed in
   * {@link RepairResult.discarded} and flagged `dangling-dropped`, so nothing disappears
   * without a trace. Only the fragment is dropped: the container closes and a record written
   * after it is still read, so under a Schema that expects a list `{"a": 1, "b"} {"c": 2}`
   * becomes `[{ a: 1 }, { c: 2 }]`. Without that declaration the two records are scored as
   * competing fragments and the loser is listed in {@link RepairResult.discarded}.
   * A broken key with a value after it is syntax to repair, not a fragment, and is left alone.
   */
  dangling?: boolean

  /**
   * How a member the model named but gave no value to comes out.
   *
   * `V:` with nothing behind it is a statement the model made - *this field, no value* - and
   * the repair has to answer it with some shape. `'keep'` (default) leaves it as an empty
   * string mid-document, exactly as the parse produced it; `'drop'` leaves the member out;
   * `'null'` writes JSON's null. A member cut off at the end of the text (`{"V":`) is the same
   * question one place over, and `'drop'` / `'null'` settle it too - `'keep'` leaves the key
   * with nothing behind it, which `JSON.stringify` then hides.
   *
   * Two things this switch is not. It never touches an `""` the model wrote: that is content,
   * and the document's own answer stands. And it does not decide whether a member exists -
   * {@link RepairOptions.dangling} does that for text the output never finished. The two are
   * read in that order: `dangling` decides whether the member is there, `emptyValue` decides
   * what a member that is there and carries nothing looks like.
   *
   * Whichever is chosen, the decision is reported: `empty-value-created` or
   * `empty-value-dropped`, and the members it was made about in
   * {@link RepairResult.emptyMembers}. The policy is applied once the answer has been chosen,
   * so it never moves the choice between rival fragments - those are ranked as they parsed.
   *
   * One setting for the whole document is all this can say. A caller whose policy is per member
   * - the empty shape the declared type implies - reads the list and settles the rest itself,
   * because the shape it wants lives with the Schema and this library does not own that
   * argument.
   */
  emptyValue?: EmptyValueMode

  /**
   * Whether a record the Schema expects inside a list is read as one item: a single object
   * under a root `array` becomes `[object]`, and sibling records written side by side
   * (`{...} {...}`, or the same without braces) become the items of that list.
   *
   * Enabled by default - the structure was declared by the Schema, so it is not a guess.
   * Set it to `false` to keep the value exactly as the document wrote it and let the
   * reported `errors` say what is missing. The cost: the record is no longer looked up
   * against `items`, so its own keys lose their Schema guide - coercion stops applying and
   * a value can run into the next key. That is why the default is `true`.
   */
  wrapArrays?: boolean

  /**
   * Whether to look for the JSON inside the input text first.
   *
   * LLM output is text, not a document: the JSON often sits inside a Markdown fence and
   * between sentences. With `true` (the default) the input is scanned for
   * quote-aware, escape-aware, bracket-balanced JSON regions and the best one is repaired;
   * prose and fences around it are dropped and reported. With `false` the whole string is
   * parsed as if it were already a JSON document (the behaviour up to 0.1.x).
   *
   * Input that already parses as JSON is never touched either way.
   */
  locate?: boolean

  /**
   * How to choose when the input contains more than one JSON fragment.
   *
   * - `'best'` (default): rank the fragments by how well they fit the Schema - fewer
   *   validation errors, more `required` fields carrying real values, more declared fields,
   *   fewer Schema keywords in the answer - and take the winner. A tie is decided by position,
   *   last first, because a model usually drafts before it answers; the tie is then reported as
   *   `ambiguous-candidates` rather than hidden. An extra key the Schema never named is not held
   *   against a fragment ({@link CandidateScore.undeclaredKeys} reports it); only an answer built
   *   out of the Schema itself is.
   * - `'last'` / `'first'`: take the position regardless of how well the fragment fits. The
   *   Schema errors of the chosen fragment are still reported.
   * - `'throw'`: reject the input outright and list the candidates with their scores.
   *
   * Without a Schema the ranking has no information to work with, so it collapses to the
   * position rule (the last fragment).
   */
  onMultiple?: 'best' | 'last' | 'first' | 'throw'

  /**
   * What to do with text the repair dropped on the floor (prose, fences, losing fragments).
   *
   * - `'report'` (default): drop it, but list it in `RepairResult.discarded`.
   * - `'throw'`: refuse the input - a caller that cannot afford to lose content should not
   *   accept a repair that discards any.
   * - `'ignore'`: drop it silently.
   */
  onDiscard?: 'report' | 'throw' | 'ignore'
}

/**
 * Represents the current path in a JSON structure.
 * A list of strings (keys) and numbers (indices).
 */
export type JSONPath = (string | number)[]

/**
 * A named observation about the input or about the choices the repair made.
 * Flags exist so that a caller can see which failures it is paying for instead of
 * guessing from the output - the failure taxonomy of LLM output is what tells an operator
 * whether another model call is worth spending.
 *
 * - Input shape: `markdown-fence`, `prose-prefix`, `trailing-chatter`,
 *   `implicit-structure`, `truncated-candidate`
 * - Decisions taken: `sibling-objects-merged`, `extra-fragments-dropped`,
 *   `duplicate-candidates`, `ambiguous-candidates`, `undeclared-keys-dropped` (a key the
 *   level's `additionalProperties` forbids), `coerced-text-dropped` (a coercion gave up
 *   the text around the value it kept)
 * - Content suspicions: `empty-required` (a `required` string field satisfied by `""` -
 *   schema-valid and information-free), `schema-echo-detected` (the model reproduced the
 *   Schema instead of filling it in)
 * - Limits reached: `nesting-limited` (a document deeper than the parser reads, with the text
 *   it never reached listed in `discarded`)
 */
/**
 * A difference in how a declared property name is spelled that `keyMatching` may be told to
 * ignore. Named one at a time because a caller that owns a key grammar buys these separately:
 * a minimal contract may accept the Schema's display name while keeping case and separators
 * byte-exact, and `true` cannot say that.
 *
 * - `case`: `USER-NAME` is `user-name`.
 * - `separators`: the written boundary between words is free, so `user_name`, `user-name` and
 *   `user name` are one name. camelCase writes that boundary as a letter-case change, so
 *   `userName` only collides with them when `case` is selected too - a boundary written as a
 *   case difference is invisible to a case-sensitive comparison.
 */
export type KeyMatchForm = 'case' | 'separators'

/**
 * `keyMatching` spelled out: the forms in force, which characters count as a separator, and
 * the alternative names the Schema declares under keywords this library does not read.
 */
export interface KeyMatchSpec {
  /** Which spelling differences are not differences. `true` takes every form, `false`/`[]` none. */
  forms?: boolean | readonly KeyMatchForm[]
  /**
   * The characters that count as a word separator when the `separators` form is on.
   * Default: {@link KEY_SEPARATORS}. A caller with its own separator set passes it, so the
   * same bytes resolve the same way in every channel it reads.
   */
  separators?: readonly string[]
  /** Canonical declared property name -> other names the document may use for it. */
  aliases?: Record<string, readonly string[]>
}

/** A comment style. See {@link RepairOptions.comments}. */
export type CommentStyle = 'line' | 'block' | 'hash'

/** A language whose bare-token literals a model may write. See {@link RepairOptions.literals}. */
export type LiteralDialect = 'js' | 'python'

/** How much a backslash is trusted as an escape. See {@link RepairOptions.escapes}. */
export type EscapeMode = 'json5' | 'json' | 'raw'

/** How a member that carries no value is expressed. See {@link RepairOptions.emptyValue}. */
export type EmptyValueMode = 'keep' | 'drop' | 'null'

export type RepairFlag =
  | 'markdown-fence'
  | 'prose-prefix'
  | 'trailing-chatter'
  | 'implicit-structure'
  | 'truncated-candidate'
  | 'sibling-objects-merged'
  | 'extra-fragments-dropped'
  | 'duplicate-candidates'
  | 'ambiguous-candidates'
  | 'empty-required'
  | 'schema-echo-detected'
  /** A quoted value's closing quote was inferred (see `unescapedQuotes`). */
  | 'unescaped-quote-inferred'
  /** A comment was skipped between two members (see `comments`). */
  | 'comment-skipped'
  /**
   * A comment in a style that was not asked for ended up inside a value. `comments` decides
   * whether a comment is read, and {@link RepairOptions.comments} says what the default costs;
   * this is that cost, named, so it can be seen without reading the value back.
   */
  | 'comment-in-value'
  /** A bare token was read as a literal of another language (see `literals`). */
  | 'non-json-literal'
  /**
   * The document contains an escape strict JSON would reject (`"\$10"`, `"a\qb"`, `"\x41"`,
   * `"\xg"). How it was read depends on {@link RepairOptions.escapes} - unwrapped, or left as
   * written - but the caller is told either way, because the value lost or gained a backslash.
   */
  | 'invalid-escape'
  /** A key the output never finished was dropped; its text is in `discarded`. */
  | 'dangling-dropped'
  /**
   * A member the model named but left empty was given a value (see `emptyValue`). Where the
   * value came from is what this says; {@link RepairFlag.empty-required} says what an empty
   * value is worth, and both can be true of the same member.
   */
  | 'empty-value-created'
  /**
   * A member the model named but left empty was left out of the answer (see `emptyValue`).
   * Its text is not in `discarded`: nothing the model wrote is gone, only the field itself.
   */
  | 'empty-value-dropped'
  /**
   * A key the level's effective `additionalProperties` forbids was dropped; its text is in
   * `discarded` too, so a strict Schema does not silently eat what the model wrote.
   */
  | 'undeclared-keys-dropped'
  /** The parser stopped before the end of the region it was given. */
  | 'unparsed-tail'
  /**
   * A coercion kept part of a value and gave up the text around it (`"Approx. 1,200.50 USD"`
   * -> `1200.5` gives up `Approx. USD`). Giving a unit up is what
   * {@link RepairOptions.coerceTypes} is for, so only text that reads as a sentence rather than
   * a qualifier is listed in {@link RepairResult.discarded} as well - three words, or twenty
   * characters with no space to count them by.
   */
  | 'coerced-text-dropped'
  /**
   * The document is nested deeper than the parser reads (1,000 levels). The value came back as
   * far as the parser went and {@link RepairResult.discarded} holds the text it never reached -
   * the alternative was a stack overflow, which is not an outcome a caller can report on.
   */
  | 'nesting-limited'

/**
 * How well one fragment fits the Schema. Compared in this order:
 * `errors` ascending, then `requiredCovered`, `declaredCovered` descending,
 * then `schemaEchoKeys` ascending. A single extra key is not held against a fragment -
 * `additionalProperties` is the caller's business, not a ranking signal - but a fragment
 * built out of Schema keywords is.
 *
 * Coverage counts only fields that carry a usable value: `""` and a `null` the Schema does
 * not allow are not "covered", which is what stops a placeholder-only fragment from beating
 * a fragment with real data.
 */
export interface CandidateScore {
  errors: number
  requiredCovered: number
  declaredCovered: number
  /**
   * Keys the Schema never declared, by name or by `patternProperties`. Reported, and used to
   * rank only via `schemaEchoKeys`.
   */
  undeclaredKeys: number
  /** How many of those undeclared keys are JSON Schema keywords - the echo signature. */
  schemaEchoKeys: number
}

/**
 * A JSON region located inside a larger piece of text, given as offsets into that text so
 * the caller can line it up against what the model actually returned.
 */
export interface LocatedJson {
  start: number
  end: number
  text: string
  flags: RepairFlag[]
}

/**
 * A JSON fragment found in the input text, with the score it earned against the Schema.
 */
export interface JsonCandidate extends LocatedJson {
  score: CandidateScore
}

/**
 * A JSON Schema violation, located by path so it can be handed back to a model verbatim.
 */
export interface ValidationError {
  path: JSONPath
  message: string
}

/**
 * A member the input named and left empty: where it lives, and whether the parse wrote a
 * value into it.
 *
 * The parser records these rather than deciding what they should hold. The shape of an absent
 * value is the caller's call ({@link RepairOptions.emptyValue}), and the answer has to be
 * settled once the fragment has won - deciding it during parsing would change how rival
 * fragments score.
 *
 * The list is what lets a caller settle the question per member. {@link RepairOptions.emptyValue}
 * is one setting for the whole document, so a policy that asks what the **declared type**
 * implies (`string` -> `""`, `array` -> `[]`, a type with no empty shape -> nothing) can only be
 * answered by the party holding the Schema - and only with the paths this reports. This library
 * settles the shapes it can state, names which members it settled, and leaves the argument over
 * the rest where it belongs.
 */
export interface EmptyMember {
  /** The path of the object holding the member, as the Schema sees it. */
  path: JSONPath
  /**
   * The member's name: the key a level declares, or the index of a list element. A key is the
   * canonical name the Schema declared, not the spelling in the document - which is what the
   * answer holds too, so a `keyMatching` match leaves the path resolvable in
   * {@link RepairResult.value}.
   */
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
 * Everything a repair produced: the value, what was noticed about the input, what still
 * fails against the Schema, what was discarded to get there, and which members it settled.
 */
export interface RepairResult<T = any> {
  value: T
  flags: RepairFlag[]
  errors: ValidationError[]
  candidates: JsonCandidate[]
  discarded: string[]
  /**
   * The members the input named and left empty, in the order they were read (see
   * {@link EmptyMember}). `flags` reports `empty-value-created` / `empty-value-dropped` without
   * saying where, which is enough to notice the decision and not enough to act on it; this is
   * the where.
   *
   * It describes the parse, not the policy: the members are named whichever way
   * {@link RepairOptions.emptyValue} settled them, and a member `'drop'` removed from `value` is
   * still listed - at the position the parse wrote, so replaying them walks back to front, as
   * the settling does. Only the fragment that won is listed. A `created: false` entry names a
   * key the text ran out behind, which under `'keep'` is present in `value` and holds nothing.
   */
  emptyMembers: EmptyMember[]
}
