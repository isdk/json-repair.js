import type { CommentStyle, LiteralDialect } from './types.js'

/**
 * What a `true | false | list` option selects.
 *
 * The dialect options all read the same way: `true` takes everything, `false` and `[]` take
 * nothing, and a list takes exactly what the caller named. `undefined` is the default, which
 * is spelled out per option here rather than baked into `true` so that a default can stay
 * narrower than the full set.
 */
export function selection<T>(
  value: boolean | readonly T[] | undefined,
  everything: readonly T[],
  theDefault: readonly T[] = everything
): T[] {
  if (value === undefined) return [...theDefault]
  if (typeof value === 'boolean') return value ? [...everything] : []
  return [...value]
}

/** The dialects {@link RepairOptions.literals} can name. */
export const LITERAL_DIALECTS: readonly LiteralDialect[] = ['js', 'python']

/** Both dialects: a model that writes neither is the only case where this is wrong. */
export const LITERAL_DEFAULT: readonly LiteralDialect[] = LITERAL_DIALECTS

/** The comment styles {@link RepairOptions.comments} can name. */
export const COMMENT_STYLES: readonly CommentStyle[] = ['line', 'block', 'hash']

/** Strict JSON has no comments, so the default reads none. */
export const COMMENT_DEFAULT: readonly CommentStyle[] = []
