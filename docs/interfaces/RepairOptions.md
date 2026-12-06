[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairOptions

# Interface: RepairOptions

Defined in: [types.ts:4](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L4)

Options for the JSON repair process.

## Properties

### additionalProperties?

> `optional` **additionalProperties?**: `boolean` \| `object`

Defined in: [types.ts:89](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L89)

The JSON Schema keyword `additionalProperties`, given as the default for every level that
does not state it itself. One keyword, one rule: a Schema that writes
`additionalProperties: false` on a level needs no option for that level to obey it, and a
level that writes its own outranks the default here.

- `true` (the default, and what JSON Schema assumes): keys the level does not declare are
  kept in the output.
- `false`: such keys are dropped, listed in [RepairResult.discarded](RepairResult.md#discarded) and flagged
  `undeclared-keys-dropped`, so the value fits the Schema without content going missing.
- a Schema (e.g. `{ type: 'string' }`): such keys are kept, and their values are coerced
  and validated against that Schema - the way to describe a free-form map (`labels`,
  `counts`) once instead of at every level.

Dropping applies only at a level that declares `properties`. A level that declares none
(`type: 'object'` alone, or no Schema at all) is free-form: it has no "extra" keys, and
emptying it would destroy the answer rather than tighten it.

***

### coerceTypes?

> `optional` **coerceTypes?**: `boolean`

Defined in: [types.ts:69](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L69)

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

Defined in: [types.ts:128](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L128)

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

Defined in: [types.ts:190](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L190)

Whether a key or separator the output was cut off at is dropped or kept.

`{"a": 1, "b`: `true` (default) gives `{ a: 1 }`. `false` gives `{ a: '1, "b' }` - the
fragment written into a field that was already correct, which is exactly what this option
exists to prevent. Dropping is the default, and the dropped text is listed in
[RepairResult.discarded](RepairResult.md#discarded) and flagged `dangling-dropped`, so nothing disappears
without a trace. Only the fragment is dropped: the container closes and a record written
after it is still read, so under a Schema that expects a list `{"a": 1, "b"} {"c": 2}`
becomes `[{ a: 1 }, { c: 2 }]`. Without that declaration the two records are scored as
competing fragments and the loser is listed in [RepairResult.discarded](RepairResult.md#discarded).
A broken key with a value after it is syntax to repair, not a fragment, and is left alone.

***

### emptyValue?

> `optional` **emptyValue?**: [`EmptyValueMode`](../type-aliases/EmptyValueMode.md)

Defined in: [types.ts:218](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L218)

How a member the model named but gave no value to comes out.

`V:` with nothing behind it is a statement the model made - *this field, no value* - and
the repair has to answer it with some shape. `'keep'` (default) leaves it as an empty
string mid-document, exactly as the parse produced it; `'drop'` leaves the member out;
`'null'` writes JSON's null. A member cut off at the end of the text (`{"V":`) is the same
question one place over, and `'drop'` / `'null'` settle it too - `'keep'` leaves the key
with nothing behind it, which `JSON.stringify` then hides.

Two things this switch is not. It never touches an `""` the model wrote: that is content,
and the document's own answer stands. And it does not decide whether a member exists -
[RepairOptions.dangling](#dangling) does that for text the output never finished. The two are
read in that order: `dangling` decides whether the member is there, `emptyValue` decides
what a member that is there and carries nothing looks like.

Whichever is chosen, the decision is reported: `empty-value-created` or
`empty-value-dropped`, and the members it was made about in
[RepairResult.emptyMembers](RepairResult.md#emptymembers). The policy is applied once the answer has been chosen,
so it never moves the choice between rival fragments - those are ranked as they parsed.

One setting for the whole document is all this can say. A caller whose policy is per member
- the empty shape the declared type implies - reads the list and settles the rest itself,
because the shape it wants lives with the Schema and this library does not own that
argument.

***

### escapes?

> `optional` **escapes?**: [`EscapeMode`](../type-aliases/EscapeMode.md)

Defined in: [types.ts:175](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L175)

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

> `optional` **keyMatching?**: `boolean` \| [`KeyMatchSpec`](KeyMatchSpec.md) \| ((`key`, `properties`) => `string` \| `undefined`)

Defined in: [types.ts:25](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L25)

Which spellings of a declared property name the document may use.

- `false` (default): Only an exactly declared key counts as a match.
- `true`: every form on - case- and separator-insensitive, so `user_name`, `userName`,
  `USER-NAME` and `user name` all resolve to the declared key.
- `KeyMatchSpec`: names the forms one by one (`{ forms: ['case'] }`), the separator
  characters, and the alternative names the Schema declares under another keyword
  (`aliases`) - a caller that owns its own key grammar passes that grammar here rather
  than inheriting this library's.
- `(key: string, properties: string[]) => string | undefined`: Custom mapping logic;
  it receives the incoming key and the declared names, and returns the name to use
  (or `undefined` to fall back to the incoming key).

A match renames the key to the Schema's name in the output and makes nested Schema
lookups (and therefore type coercion) work for it.
It also decides where greedy capture stops: a selected form makes the variant of a declared
key (`user_name:` for `userName`) end the value in front of it.
When you reuse a `SchemaWalker`, pass this option to `SchemaWalker.create()`.

***

### literals?

> `optional` **literals?**: `boolean` \| [`LiteralDialect`](../type-aliases/LiteralDialect.md)[]

Defined in: [types.ts:151](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L151)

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

Defined in: [types.ts:244](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L244)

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

Defined in: [types.ts:273](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L273)

What to do with text the repair dropped on the floor (prose, fences, losing fragments).

- `'report'` (default): drop it, but list it in `RepairResult.discarded`.
- `'throw'`: refuse the input - a caller that cannot afford to lose content should not
  accept a repair that discards any.
- `'ignore'`: drop it silently.

***

### onMultiple?

> `optional` **onMultiple?**: `"best"` \| `"last"` \| `"first"` \| `"throw"`

Defined in: [types.ts:263](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L263)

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

Defined in: [types.ts:45](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L45)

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

Defined in: [types.ts:108](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L108)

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

Defined in: [types.ts:231](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L231)

Whether a record the Schema expects inside a list is read as one item: a single object
under a root `array` becomes `[object]`, and sibling records written side by side
(`{...} {...}`, or the same without braces) become the items of that list.

Enabled by default - the structure was declared by the Schema, so it is not a guess.
Set it to `false` to keep the value exactly as the document wrote it and let the
reported `errors` say what is missing. The cost: the record is no longer looked up
against `items`, so its own keys lose their Schema guide - coercion stops applying and
a value can run into the next key. That is why the default is `true`.
