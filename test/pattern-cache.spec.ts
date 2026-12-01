import { describe, expect, it, vi } from 'vitest'

import { BoundedCache } from '../src/cache.js'

/**
 * Patterns are compiled per property name and kept for the life of the process, while the names
 * arrive from whatever Schema a caller brings next. A Map that never lets go is a leak measured
 * in Schemas served - about a kilobyte per name - so both pattern caches are bounded, and this
 * is the one piece of logic that keeps them that way.
 */
describe('BoundedCache', () => {
  it('compiles a value once and hands back the same one', () => {
    const compile = vi.fn((key: string) => ({ key }))
    const cache = new BoundedCache<string, { key: string }>(10)

    const first = cache.compute('a', compile)
    const second = cache.compute('a', compile)

    expect(compile).toHaveBeenCalledTimes(1)
    expect(second).toBe(first)
  })

  it('never grows past its ceiling', () => {
    const cache = new BoundedCache<number, string>(100)
    for (let key = 0; key < 1000; key++) cache.compute(key, (k) => String(k))
    expect(cache.size).toBe(100)
  })

  it('lets the entry it added first go, not the one it just added', () => {
    const compiled: number[] = []
    const cache = new BoundedCache<number, string>(3)
    const compile = (key: number) => {
      compiled.push(key)
      return String(key)
    }
    for (const key of [1, 2, 3, 4]) cache.compute(key, compile)

    // The oldest is gone and has to be compiled again; the newest is still there.
    cache.compute(1, compile)
    cache.compute(4, compile)
    expect(compiled).toEqual([1, 2, 3, 4, 1])
    expect(cache.size).toBe(3)
  })

  it('keeps a value that is asked for again within the ceiling', () => {
    const cache = new BoundedCache<string, RegExp>(2)
    const pattern = /^a$/
    cache.compute('a', () => pattern)
    cache.compute('b', () => /^b$/)
    expect(cache.compute('a', () => /^nope$/)).toBe(pattern)
  })
})
