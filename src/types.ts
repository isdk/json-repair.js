/**
 * Options for the JSON repair process.
 */
export interface RepairOptions {
  /**
   * Fuzzy matching of property keys against the Schema's declared `properties`.
   *
   * - `false` (default): Only an exactly declared key counts as a match.
   * - `true`: Case-insensitive and separator-insensitive matching, so `user_name`,
   *   `userName`, `USER-NAME` and `user name` all resolve to the declared key.
   * - `(key: string, properties: string[]) => string | undefined`: Custom mapping logic;
   *   it receives the incoming key and the declared names, and returns the name to use
   *   (or `undefined` to fall back to the incoming key).
   *
   * A match renames the key to the Schema's name in the output and makes nested Schema
   * lookups (and therefore type coercion) work for it.
   * It also decides where greedy capture stops: with `true` a separator or case variant of a
   * declared key (`user_name:` for `userName`) ends the value in front of it.
   * When you reuse a `SchemaWalker`, pass this option to `SchemaWalker.create()`.
   */
  keyMatching?:
    | boolean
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
   */
  coerceTypes?: boolean

  /**
   * Defines how to handle properties not defined in the Schema.
   *
   * - `'keep'` (default): Keeps these extra properties in the output.
   * - `'remove'`: Drops them. Only applies at a level whose Schema declares `properties`;
   *   a free-form level has no "extra" keys and is left untouched.
   *
   * This option is independent from the JSON Schema keyword `additionalProperties: false`,
   * which is respected on its own when validating incoming keys.
   */
  additionalProperties?: 'keep' | 'remove'
}

/**
 * Represents the current path in a JSON structure.
 * A list of strings (keys) and numbers (indices).
 */
export type JSONPath = (string | number)[]
