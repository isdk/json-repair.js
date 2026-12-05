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
    expect(pkg.files).toEqual([
      'dist',
      'README.cn.md',
      'CHANGELOG.md',
      'LICENSE-MIT',
    ])
    // What was in the tarball because nothing was declared: coverage output and the
    // toolchain's configuration. `CHANGELOG.md` is in `files` because a reader of the installed
    // package - and the person deciding whether to take a breaking change - should not have to
    // go to the repository to find out what changed.
    for (const unwanted of ['coverage', 'src', 'test', 'example'])
      expect(pkg.files).not.toContain(unwanted)
    // `docs/` is generated markdown for whoever reads the repository. A consumer resolves types
    // from `dist/index.d.ts`, so shipping the same pages again only makes the tarball four
    // times bigger and gives an editor a second, older copy of the API to read.
    expect(pkg.files).not.toContain('docs')
  })

  it('names one repository, and points at the issue tracker', () => {
    // Both fields had been wrong: `bugs` pointed at a user called `@isdk` (404), and
    // `repository` was absent from the file after a tool edited it. This is npm's own metadata -
    // the package page links to it - and it is separate from what the release tool manages for
    // changelog links; see the `release.links` assertion below.
    expect(pkg.repository).toEqual({
      type: 'git',
      url: 'git+https://github.com/isdk/json-repair.js.git',
    })
    expect(pkg.bugs).toBe('https://github.com/isdk/json-repair.js/issues')
    expect(pkg.homepage).toBe('https://github.com/isdk/json-repair.js')
  })

  it('ignores the generated docs, and force-adds them to the repository anyway', () => {
    // The pair goes together and is deliberate. `.gitignore` says `docs/` is typedoc output -
    // derivable, not something to hand-edit - while the pages are committed anyway, because the
    // repository is where a reader looks an option up. Only `git add -f` gets an ignored,
    // generated file in, which is what the release script does for the new type page every
    // added option brings.
    const ignored = readFileSync(
      new URL('../.gitignore', import.meta.url),
      'utf8'
    )
      .split('\n')
      .map((line) => line.trim())
    expect(ignored).toContain('docs/')
    expect(pkg.scripts.release).toContain('git add -f docs')
    // And they stay out of the package: a consumer resolves types from `dist/index.d.ts`.
    expect(pkg.files).not.toContain('docs')
  })

  it('repairs the changelog links the release tool writes', () => {
    // A repository called `json-repair.js` is one the release tool cannot read: its URL parser
    // takes the `.js` for a file extension, and every link it writes comes out as
    // `https://github.com///commit/<sha>`. Changing the field to another shape does not help -
    // the git remote and the `homepage` are parsed the same way. The fix is therefore after the
    // tool, and this assertion keeps it from being tidied away as dead weight.
    expect(pkg.scripts['release.links']).toContain(
      's|github.com///|github.com/isdk/json-repair.js/|g'
    )
  })

  it('states the Node floor the dependencies imply', () => {
    // Both dependencies are ESM-only, so the `require` entry needs `require()` of an ES module:
    // unflagged in Node 20.19 and 22.12. `engines` states the floor for the package as published,
    // not just for the ESM entry.
    expect(pkg.engines.node).toBe('>=20.19')
  })

  it('builds the library before it packs, and leaves the docs to `release`', () => {
    // Without a build here, a publish from a dirty tree ships whatever `dist` happened to contain.
    expect(pkg.scripts.prepublishOnly).toBe('pnpm run build:lib')
    // But the library only, not the whole `build`: `doc:md` writes `docs/`, which is generated for
    // the repository and excluded from `files`, so running it at publish time regenerates pages
    // nobody installs and rewrites every one of them, since TypeDoc links every source line.
    expect(pkg.scripts.prepublishOnly).not.toContain('doc')
  })
})
