/**
 * A cache that stops growing.
 *
 * The parser and the locator compile a pattern per property name and share it across calls,
 * which is what keeps the boundary probe cheap. The names come from whatever Schema a caller
 * brings next, so a Map that never lets go is a slow leak measured in Schemas served - about a
 * kilobyte per name, held long after the Schema that named it is gone.
 *
 * Letting the entry that was added first go costs one recompiled pattern, which is microseconds
 * next to the document being repaired, and it puts a ceiling on the memory. Nothing here depends
 * on which entry goes, so there is no bookkeeping to make that choice smarter.
 */
export class BoundedCache<K, V> {
  private readonly entries = new Map<K, V>()

  constructor(private readonly max: number) {}

  /** The value for `key`, produced by `compile` the first time that key is asked for. */
  compute(key: K, compile: (key: K) => V): V {
    const found = this.entries.get(key)
    if (found !== undefined) return found

    const value = compile(key)
    this.entries.set(key, value)
    if (this.entries.size > this.max)
      this.entries.delete(this.entries.keys().next().value as K)
    return value
  }

  /** How many entries are held now. */
  get size(): number {
    return this.entries.size
  }
}

/**
 * How many compiled patterns one of the pattern caches holds. A Schema with thousands of property
 * names still fits; what the ceiling buys back is a process that repairs for many Schemas.
 */
export const PATTERN_CACHE_MAX = 2000
