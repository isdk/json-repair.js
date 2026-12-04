import type {
  CommentStyle,
  KeyMatchForm,
  KeyMatchSpec,
  LiteralDialect,
  RepairOptions,
} from './types.js'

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

/**
 * The characters that count as a word separator when the `separators` form is on.
 * camelCase is not in this list: it writes the boundary as a letter-case change, which only a
 * case-folding comparison can see - see {@link KeyMatchForm}.
 */
export const KEY_SEPARATORS: readonly string[] = [
  ' ',
  '\t',
  '\n',
  '\r',
  '_',
  '-',
  '.',
]

/** What a `keyMatching` option resolves to. One place, so no reader of the option re-derives it. */
export interface ResolvedKeyMatching {
  /** The `case` form: compare without regard to letter case. */
  foldCase: boolean
  /** The separator characters in force, or `null` when the `separators` form is off. */
  separators: readonly string[] | null
  /** Canonical declared name -> the other names the document may use for it. */
  aliases: Record<string, readonly string[]>
  /** A caller-supplied resolver; it decides itself and replaces the forms. */
  matcher: ((key: string, properties: string[]) => string | undefined) | null
}

/**
 * Reads {@link RepairOptions.keyMatching} once into a form the readers can use.
 *
 * `true` is every form with this library's separator set - the historical fuzzy matching.
 * A spec names the forms one at a time, so a caller that owns a key grammar (NObj, for
 * instance) can keep its separator set and its display-name aliases identical across the
 * channels it reads; inheriting `true` there would silently widen the contract.
 */
export function keyMatchingOf(
  keyMatching: RepairOptions['keyMatching']
): ResolvedKeyMatching {
  if (typeof keyMatching === 'function')
    return {
      foldCase: false,
      separators: null,
      aliases: {},
      matcher: keyMatching,
    }
  if (keyMatching === undefined || keyMatching === false)
    return { foldCase: false, separators: null, aliases: {}, matcher: null }
  const spec: KeyMatchSpec = keyMatching === true ? {} : keyMatching
  const forms = selection<KeyMatchForm>(spec.forms, ['case', 'separators'])
  return {
    foldCase: forms.includes('case'),
    separators: forms.includes('separators')
      ? (spec.separators ?? KEY_SEPARATORS)
      : null,
    aliases: spec.aliases ?? {},
    matcher: null,
  }
}

/** Compiled separator classes, keyed by the character list that produced them. */
const separatorPatterns = new Map<string, RegExp>()

/**
 * The same-name test used by `keyMatching`: both sides folded by the forms in force, so the
 * declared name and the name in the document collide exactly as often as the caller asked.
 */
export function foldKeyName(name: string, match: ResolvedKeyMatching): string {
  let out = name
  if (match.separators) {
    const key = match.separators.join('')
    let pattern = separatorPatterns.get(key)
    if (!pattern) {
      pattern = new RegExp(
        `[${match.separators.map((c) => c.replace(/[\\\]^-]/g, '\\$&')).join('')}]`,
        'g'
      )
      separatorPatterns.set(key, pattern)
    }
    out = out.replace(pattern, '')
  }
  return match.foldCase ? out.toLowerCase() : out
}
