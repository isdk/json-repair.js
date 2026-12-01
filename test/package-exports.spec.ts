import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

/**
 * The published shape of the package, asserted rather than remembered.
 *
 * Both build outputs have been produced for a while and neither was reachable: `exports` named
 * only the ESM file, so `require('@isdk/json-repair')` failed and the CJS types were never found.
 * These assertions are on `package.json` alone - no build, no install - because the failure was a
 * field that drifted, not a bundler.
 */
const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
)

describe('package.json', () => {
  it('offers both entry kinds, each with its own types', () => {
    expect(pkg.exports['.']).toEqual({
      import: {
        types: './dist/index.d.ts',
        default: './dist/index.js',
      },
      require: {
        types: './dist/index.d.cts',
        default: './dist/index.cjs',
      },
    })
    // For a resolver that reads no `exports` map at all.
    expect(pkg.main).toBe('./dist/index.cjs')
    expect(pkg.module).toBe('./dist/index.js')
    expect(pkg.types).toBe('./dist/index.d.ts')
  })

  it('publishes the built surface and the READMEs, nothing else', () => {
    expect(pkg.files).toEqual(['dist', 'docs', 'README.cn.md', 'LICENSE-MIT'])
    // The two things that were in the tarball because nothing was declared: coverage output and
    // the toolchain's configuration.
    for (const unwanted of ['coverage', 'src', 'test', 'example'])
      expect(pkg.files).not.toContain(unwanted)
  })

  it('states the Node floor the dependencies imply', () => {
    // Both dependencies are ESM-only, so the `require` entry needs `require()` of an ES module:
    // unflagged in Node 20.19 and 22.12. `engines` states the floor for the package as published,
    // not just for the ESM entry.
    expect(pkg.engines.node).toBe('>=20.19')
  })

  it('builds before it packs', () => {
    // Without this, a publish from a dirty tree ships whatever `dist` happened to contain.
    expect(pkg.scripts.prepublishOnly).toBe('pnpm run build')
  })
})
