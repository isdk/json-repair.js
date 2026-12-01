[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairOptions

# Interface: RepairOptions

Defined in: [types.ts:4](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L4)

Options for the JSON repair process.

## Properties

### additionalProperties?

> `optional` **additionalProperties?**: `"keep"` \| `"remove"`

Defined in: [types.ts:76](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L76)

Defines how to handle properties not defined in the Schema.

- `'keep'` (default): Keeps these extra properties in the output.
- `'remove'`: Drops them. Only applies at a level whose Schema declares `properties`;
  a free-form level has no "extra" keys and is left untouched.

This option is independent from the JSON Schema keyword `additionalProperties: false`,
which is respected on its own when validating incoming keys.

***

### coerceTypes?

> `optional` **coerceTypes?**: `boolean`

Defined in: [types.ts:64](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L64)

Whether to coerce values to the type the Schema declares. Enabled by default.

- `true` (default): `"Approx. 1,200.50 USD"` becomes `1200.5`, `"yes"` becomes `true`,
  `"Processing!"` becomes the enum entry it fuzzy matches, `12` becomes `"12"` when the
  Schema says `type: 'string'`.
- `false`: values are returned exactly as they were parsed.

Coercion needs the Schema of the property the value belongs to; a level that declares
no types is left alone.

Coercing to a declared `string` reuses the text the document wrote, not the number it
parsed to, so a leading zero survives: `{ id: 01234 }` becomes `"01234"`.
`null` and structures (`{}` / `[]`) are never stringified - `"null"` and
`"[object Object]"` are not what a `type: 'string'` declaration asks for.

A coercion that keeps part of a value and gives up the text around it says so:
`coerced-text-dropped`. A unit given up that way (`Approx. USD`) is the option doing its
job; text long enough to read as a sentence is listed in [RepairResult.discarded](RepairResult.md#discarded)
too, because greedy capture can run a value into prose the model wrote after it
(`age: 30\n\nHope this helps!}` -> `30`) and the sentence would otherwise leave no trace.

***

### comments?

> `optional` **comments?**: `boolean` \| [`CommentStyle`](../type-aliases/CommentStyle.md)[]

Defined in: [types.ts:115](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L115)

Which comment styles are skipped, and only where a member is expected: between two
fields, after `{` or `[`, before a closing bracket, and after a completed value.

Strict JSON has no comments, so this is off by default - skipping one consumes
characters, and only the caller knows which style its models write. Open the style you
actually see.

- `'line'`  - `//` to the end of the line (JSONC, and most JavaScript-trained models).
- `'block'` - `/* ... */`, and only when it is closed: an unterminated `/*` stays text.
- `'hash'`  - `#` to the end of the line (Python-trained models).
- `true`    - all three. `false` or `[]` - none, which is the default.

A style is never recognised inside a string or inside a bare token, so
`url: https://x.com/a`, `issue: #123` and `"#ff0000"` survive every setting. With the
default, a comment written between two fields ends up inside one of them; turning the
switch on is what prevents that. Emits `comment-skipped`.

***

### dangling?

> `optional` **dangling?**: `boolean`

Defined in: [types.ts:175](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L175)

Whether a key or separator the output was cut off at is dropped or kept.

`{"a": 1, "b`: `true` (default) gives `{ a: 1 }`. `false` gives `{ a: '1, "b' }` - the
fragment written into a field that was already correct, which is exactly what this option
exists to prevent. Dropping is the default, and the dropped text is listed in
[RepairResult.discarded](RepairResult.md#discarded) and flagged `dangling-dropped`, so nothing disappears
without a trace. Only the fragment is dropped: the container closes and a record written
after it is still read, so `{"a": 1, "b"} {"c": 2}` becomes `[{ a: 1 }, { c: 2 }]`. A
broken key with a value after it is syntax to repair, not a fragment, and is left alone.

***

### escapes?

> `optional` **escapes?**: [`EscapeMode`](../type-aliases/EscapeMode.md)

Defined in: [types.ts:162](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L162)

How much the parser trusts the backslashes a document writes.

The three settings read as one axis - how far the document's escapes are escapes:

- `'json5'` (default): JSON's own escapes decode, the JSON5-style `\xNN` decodes to the
  character it names, and an escape of a character that needs none is unwrapped
  (`"\$10"` -> `$10`, `"C:\Users"` -> `C:Users`) the way JSON5 reads one.
- `'json'`: only the escapes JSON defines decode. Anything else stays exactly as the
  document wrote it, backslash included (`"C:\Users"` -> `C:\Users`), so markdown and
  LaTeX punctuation keeps its backslashes and a path keeps its separators.
- `'raw'`: nothing decodes - a backslash is content. `"C:\temp"` is a path, not a tab,
  and `"\frac{a}{b}"` is a LaTeX command, not a form feed. The setting is honest about
  what it costs: it applies to escapes JSON defines too, so `"a\nb"` stays two characters
  and a value can no longer carry a newline. Use it when the values are paths, regular
  expressions or markup rather than prose.

A backslash is structural in every setting: it always keeps the character behind it inside
the string, so a value is never cut where the model escaped something. An incomplete hex
escape (`\xg`, `\uZZ`) decodes nothing in every setting and stays as written.
Whichever is chosen, an escape strict JSON would reject is reported as `invalid-escape`.

***

### keyMatching?

> `optional` **keyMatching?**: `boolean` \| ((`key`, `properties`) => `string` \| `undefined`)

Defined in: [types.ts:21](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L21)

Fuzzy matching of property keys against the Schema's declared `properties`.

- `false` (default): Only an exactly declared key counts as a match.
- `true`: Case-insensitive and separator-insensitive matching, so `user_name`,
  `userName`, `USER-NAME` and `user name` all resolve to the declared key.
- `(key: string, properties: string[]) => string | undefined`: Custom mapping logic;
  it receives the incoming key and the declared names, and returns the name to use
  (or `undefined` to fall back to the incoming key).

A match renames the key to the Schema's name in the output and makes nested Schema
lookups (and therefore type coercion) work for it.
It also decides where greedy capture stops: with `true` a separator or case variant of a
declared key (`user_name:` for `userName`) ends the value in front of it.
When you reuse a `SchemaWalker`, pass this option to `SchemaWalker.create()`.

***

### literals?

> `optional` **literals?**: `boolean` \| [`LiteralDialect`](../type-aliases/LiteralDialect.md)[]

Defined in: [types.ts:138](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L138)

Which bare tokens (tokens with no quotes around them) are read as a literal of another
language.

`ok: True` means `true`, not the word `True`: the token carries no quotes, so it is not a
string in any JSON dialect either - reading it as a literal is reading the model, while
turning it into `'True'` invents a value.

- `'python'` - `True` -> `true`, `False` -> `false`, `None` -> `null`.
- `'js'`     - `undefined` -> `null`. `NaN` is left as the text it spells: no JSON number
  can carry it, so the reported errors point at the field instead of the parser inventing
  a value that cannot be serialised.
- `true`     - both dialects, which is the default. `false` or `[]` - neither: the token
  becomes the string it spells.

A model trained on JavaScript does not write `None` and a Python-trained one rarely writes
`undefined`, so the list is how you say which of them can occur. It never applies to a
quoted `"True"` (always a string), never to a key, and never to a path whose Schema names
a type - there [coerceTypes](#coercetypes) decides, and it already reads `True` as `true`.
Emits `non-json-literal`.

***

### locate?

> `optional` **locate?**: `boolean`

Defined in: [types.ts:201](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L201)

Whether to look for the JSON inside the input text first.

LLM output is text, not a document: the JSON often sits inside a Markdown fence and
between sentences. With `true` (the default) the input is scanned for
quote-aware, escape-aware, bracket-balanced JSON regions and the best one is repaired;
prose and fences around it are dropped and reported. With `false` the whole string is
parsed as if it were already a JSON document (the behaviour up to 0.1.x).

Input that already parses as JSON is never touched either way.

***

### onDiscard?

> `optional` **onDiscard?**: `"throw"` \| `"report"` \| `"ignore"`

Defined in: [types.ts:230](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L230)

What to do with text the repair dropped on the floor (prose, fences, losing fragments).

- `'report'` (default): drop it, but list it in `RepairResult.discarded`.
- `'throw'`: refuse the input - a caller that cannot afford to lose content should not
  accept a repair that discards any.
- `'ignore'`: drop it silently.

***

### onMultiple?

> `optional` **onMultiple?**: `"best"` \| `"last"` \| `"first"` \| `"throw"`

Defined in: [types.ts:220](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L220)

How to choose when the input contains more than one JSON fragment.

- `'best'` (default): rank the fragments by how well they fit the Schema - fewer
  validation errors, more `required` fields carrying real values, more declared fields,
  fewer Schema keywords in the answer - and take the winner. A tie is decided by position,
  last first, because a model usually drafts before it answers; the tie is then reported as
  `ambiguous-candidates` rather than hidden. An extra key the Schema never named is not held
  against a fragment ([CandidateScore.undeclaredKeys](CandidateScore.md#undeclaredkeys) reports it); only an answer built
  out of the Schema itself is.
- `'last'` / `'first'`: take the position regardless of how well the fragment fits. The
  Schema errors of the chosen fragment are still reported.
- `'throw'`: reject the input outright and list the candidates with their scores.

Without a Schema the ranking has no information to work with, so it collapses to the
position rule (the last fragment).

***

### stringCaptureStrategy?

> `optional` **stringCaptureStrategy?**: `"conservative"` \| `"aggressive"`

Defined in: [types.ts:40](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L40)

Strategy for greedy string capture when the strict JSON path failed for a value.

- `'aggressive'` (default): When the Schema declares property names for the current
  level, the captured value only ends at one of those declared keys. Text that merely
  looks like `"some words":` stays inside the value.
- `'conservative'`: Any text matching the `"key":` / `key:` pattern ends the value,
  which keeps the structure of the document at the cost of cutting values short.

A whitespace-containing key the Schema declares is a breakpoint in both strategies even
when the document left it unquoted (`{ Capital: Berlin, Official language: Italian }`),
because it can only be recognised from the declaration.
Neither strategy affects values that were parsed by the strict JSON path; the
boundary rules described in the README apply to those unchanged.

***

### unescapedQuotes?

> `optional` **unescapedQuotes?**: `"keep"` \| `"declared"` \| `"lookahead"`

Defined in: [types.ts:95](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L95)

Where a quoted value ends when the model left one of its quotes unescaped -
`{"t": "The "Best" Paper", "y": 2020}`.

- `'keep'` (default) - what the document spells, delimiters included:
  `t = '"The "Best" Paper"'`. Nothing is inferred, which is the rule the README section
  "How Property Boundaries Are Detected" describes.
- `'declared'` - the first quote after which a member the Schema declares begins:
  `t = 'The "Best" Paper'`. The Schema named that member, so the boundary is known rather
  than guessed - and where the Schema names nothing at that level, nothing is inferred
  either.
- `'lookahead'` - the same rule judged by the shape of the text alone, for documents with
  no Schema. It reads more, and guesses more.

A document that `JSON.parse` accepts is never affected: the strict parse is tried first,
and only a quoted value it could not close comes here. Emits `unescaped-quote-inferred`.

***

### wrapArrays?

> `optional` **wrapArrays?**: `boolean`

Defined in: [types.ts:188](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L188)

Whether a record the Schema expects inside a list is read as one item: a single object
under a root `array` becomes `[object]`, and sibling records written side by side
(`{...} {...}`, or the same without braces) become the items of that list.

Enabled by default - the structure was declared by the Schema, so it is not a guess.
Set it to `false` to keep the value exactly as the document wrote it and let the
reported `errors` say what is missing. The cost: the record is no longer looked up
against `items`, so its own keys lose their Schema guide - coercion stops applying and
a value can run into the next key. That is why the default is `true`.
