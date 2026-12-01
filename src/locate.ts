import { BoundedCache, PATTERN_CACHE_MAX } from './cache.js'
import { SchemaWalker } from './walker/index.js'
import type { LocatedJson, RepairFlag } from './types.js'

/**
 * Finds the JSON regions inside a larger piece of text.
 *
 * This is deliberately a separate front-end: the state machine in `RepairParser` repairs a
 * JSON document, and locating one inside prose needs its own quote-aware, escape-aware,
 * bracket-balanced scan. Keeping them apart means both stay testable on their own, and a
 * caller who wants to choose the region themselves can call this and repair the result.
 *
 * Two rules keep the scan from destroying content:
 *
 * - Only `"` opens a string. A `'` is common in prose (`Here's the JSON:`) and treating it
 *   as a delimiter would swallow the rest of the text; inside a `"` string, apostrophes are
 *   already covered. A raw newline closes a `"` string, because JSON strings never contain
 *   one - so an unbalanced quote in prose cannot hide the real document.
 * - Regions are never guessed at: an opener only ends where its brackets balance, or at the
 *   end of the input (flagged `truncated-candidate`).
 */

const FENCE_BEFORE = /(?:```|~~~)[ \t]*[A-Za-z0-9+_-]*\s*$/
const FENCE_AFTER = /^\s*(?:```|~~~)/

/**
 * Whether the items of a root array are records. Adjacent regions are only joined into one
 * document when they are: the parser continues a list of records after its bracket closed
 * (`[{...}] {...}`), and joining lists of anything else would hand it text it cannot read.
 */
function declaresRecordItems(walker: SchemaWalker): boolean {
  const items = walker.getSchemaForPath([0])
  if (!items) return false
  return items.type === 'object' || !!items.properties
}

/** Whether the Schema expects an array at the root of the document. */
export function expectsArrayRoot(walker: SchemaWalker): boolean {
  const root = walker.getSchemaForPath([])
  if (!root) return false
  if (Array.isArray(root.type)) return root.type.includes('array')
  return root.type === 'array' || !!root.items
}

/**
 * @param text - The text to scan, normally already trimmed by the caller.
 * @param walker - The Schema in play. It decides three things: whether adjacent sibling
 * records may be read as one array, where a record written without braces starts (a key only
 * the Schema can name), and nothing at all when no Schema is given.
 * @returns The regions in document order.
 */
export function locateJsonCandidates(
  text: string,
  walker?: SchemaWalker
): LocatedJson[] {
  const regions = scanRegions(text)

  // A record that starts without braces can swallow brackets further in:
  // `title: CVPR\nauthors: [{...}] {...}` is one document, not three candidates. When the
  // Schema declares a root key that appears before the first bracket, that is the start of
  // the document, and regions inside it are parts of it rather than rival fragments.
  const implicit = walker ? findImplicitRecordRegion(text, walker) : undefined
  if (implicit && (regions.length === 0 || implicit.start < regions[0].start)) {
    const outside = regions.filter(
      (region) => region.end > implicit.end || region.start < implicit.start
    )
    return [implicit, ...outside].map((region) => annotate(text, region))
  }

  const grouped =
    walker && expectsArrayRoot(walker) && declaresRecordItems(walker)
      ? mergeAdjacentRecords(text, regions)
      : regions
  return grouped.map((region) => annotate(text, region))
}

/**
 * Where a record that has no braces at all starts, when prose sits in front of it:
 * `Here you go:\nname: Noah, age: 30`. The only thing that can tell `name` is a key rather
 * than part of a sentence is the Schema declaring it, so the Schema supplies the offset.
 *
 * @returns A region running from the first declared key to the end of the text, or
 * `undefined` when the text names none of them.
 */
export function findImplicitRecordRegion(
  text: string,
  walker: SchemaWalker
): LocatedJson | undefined {
  // The keys of the document are declared at the root, or - when the root is a list the
  // model wrote without its brackets - at its items.
  const names = [
    ...walker.declaredPropertyNames([]),
    ...(expectsArrayRoot(walker) ? walker.declaredPropertyNames([0]) : []),
  ]
  if (names.length === 0) return undefined

  let earliest: number | undefined
  for (const name of names) {
    const match = implicitStartPattern(name).exec(text)
    const at = match?.indices?.[1]?.[0]
    if (at !== undefined && (earliest === undefined || at < earliest))
      earliest = at
  }
  if (earliest === undefined) return undefined
  return makeRegion(text, earliest, text.length, ['implicit-structure'])
}

/**
 * Compiled "a declared key starts here" patterns, shared across calls and bounded: a process that
 * repairs for many Schemas would otherwise keep a pattern for every property name it ever saw.
 */
const implicitStartPatterns = new BoundedCache<string, RegExp>(
  PATTERN_CACHE_MAX
)

function implicitStartPattern(name: string): RegExp {
  return implicitStartPatterns.compute(
    name,
    () => new RegExp(`(?:^|[{[,\\s])(${escapeForRegExp(name)})\\s*:`, 'id')
  )
}

function escapeForRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')
}

/**
 * Balanced-bracket scan. `start` records the outermost opener; a region ends where the
 * nesting returns to zero.
 */
function scanRegions(text: string): LocatedJson[] {
  const regions: LocatedJson[] = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false

  for (let i = 0; i < text.length; i++) {
    const char = text[i]

    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      else if (char === '\n') inString = false
      continue
    }

    if (char === '"') {
      inString = true
      continue
    }

    if (char === '{' || char === '[') {
      if (depth === 0) start = i
      depth++
      continue
    }

    if ((char === '}' || char === ']') && depth > 0) {
      depth--
      if (depth === 0) {
        regions.push(makeRegion(text, start, i + 1))
        start = -1
      }
    }
  }

  if (depth > 0 && start >= 0) {
    regions.push(makeRegion(text, start, text.length, ['truncated-candidate']))
  }
  return regions
}

/**
 * Joins records that sit next to each other where the Schema expects an array:
 * `{"name": "Noah"} {"name": "Ada"}`, and the same with a closed bracket in front of the
 * second record (`[{...}] {...}`), is one document holding two items - not two documents.
 * Only whitespace and commas may separate them, so a fragment that prose introduced stays a
 * separate candidate and goes through the ranking.
 */
function mergeAdjacentRecords(
  text: string,
  regions: LocatedJson[]
): LocatedJson[] {
  const merged: LocatedJson[] = []
  for (const region of regions) {
    const previous = merged[merged.length - 1]
    if (previous && /^[\s,]*$/.test(text.slice(previous.end, region.start))) {
      merged[merged.length - 1] = makeRegion(text, previous.start, region.end, [
        ...previous.flags.filter((f) => f !== 'truncated-candidate'),
        ...region.flags,
        'sibling-objects-merged',
      ])
      continue
    }
    merged.push(region)
  }
  return merged
}

function makeRegion(
  text: string,
  start: number,
  end: number,
  flags: RepairFlag[] = []
): LocatedJson {
  return { start, end, text: text.slice(start, end), flags }
}

/** Adds what the surrounding text says about a region (a Markdown fence, for instance). */
function annotate(text: string, region: LocatedJson): LocatedJson {
  const flags = [...region.flags]
  const before = text.slice(0, region.start)
  const after = text.slice(region.end)
  // A model that forgets to close its fence still gets the fence named: what matters to the
  // caller is that a wrapper was removed, not whether it was well formed.
  if (FENCE_BEFORE.test(before) && (FENCE_AFTER.test(after) || !after.trim())) {
    flags.unshift('markdown-fence')
  }
  return { ...region, flags }
}

/**
 * What the repair threw away around a chosen region: the prose between and around the JSON
 * regions (with offsets, so the caller can tell prefix from trailing chatter), and the
 * regions it did not pick. Reported separately from the flags because a caller that cannot
 * afford to lose content needs the text itself, not just a hint that something went.
 */
export function discardedText(
  text: string,
  chosen: LocatedJson,
  others: LocatedJson[]
): { prose: { text: string; start: number }[]; fragments: string[] } {
  const fragments = others.map((region) => region.text)
  const spans = [chosen, ...others].sort((a, b) => a.start - b.start)

  const prose: { text: string; start: number }[] = []
  let cursor = 0
  for (const span of spans) {
    const gap = text.slice(cursor, span.start).trim()
    if (gap) prose.push({ text: gap, start: cursor })
    cursor = Math.max(cursor, span.end)
  }
  const tail = text.slice(cursor).trim()
  if (tail) prose.push({ text: tail, start: cursor })

  return { prose, fragments }
}
