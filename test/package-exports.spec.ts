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
      'docs',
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
  })

  it('names one repository, so the release notes link somewhere', () => {
    // `commit-and-tag-version` builds every CHANGELOG link from the repository URL. The
    // shorthand string form ("https://github.com/user/repo") is not the one it parses, and a
    // URL it cannot read produced links like `https://github.com///commit/<sha>` - a changelog
    // of dead links, one per change, from 0.1.1 to 0.2.0.
    expect(pkg.repository).toEqual({
      type: 'git',
      url: 'git+https://github.com/isdk/json-repair.js.git',
    })
    // The issue tracker is a different URL from the repository: the scoped name written into it
    // pointed at a user called `@isdk` and 404ed.
    expect(pkg.bugs).toBe('https://github.com/isdk/json-repair.js/issues')
    expect(pkg.homepage).toBe('https://github.com/isdk/json-repair.js')
  })

  it('tracks the generated API docs it publishes', () => {
    // `docs/` is generated - `clean` deletes it and `build` writes it again - and it is also
    // published and tracked. Listed in `.gitignore`, `git status` goes blind to the new type
    // page every added option brings, and only `git add -f` lets it in: 0.2.0 shipped API docs
    // with no page for an option the release had just made.
    const ignored = readFileSync(
      new URL('../.gitignore', import.meta.url),
      'utf8'
    )
      .split('\n')
      .map((line) => line.trim())
    expect(ignored).not.toContain('docs')
    expect(ignored).not.toContain('docs/')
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

  it('builds before it packs', () => {
    // Without this, a publish from a dirty tree ships whatever `dist` happened to contain.
    expect(pkg.scripts.prepublishOnly).toBe('pnpm run build')
  })
})
