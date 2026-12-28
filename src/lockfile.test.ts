import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Guards package-lock.json so installs work on Vercel and in CI, which have no
 * GitHub SSH key, and stay reproducible. Git dependencies get rewritten to
 * git+ssh by npm and carry no integrity hash, so the accounts kit is installed
 * from its release tarball instead (see "Installing the kit" in README.md).
 */

type LockPackage = { version?: string; resolved?: string; integrity?: string }
type Lockfile = { packages: Record<string, LockPackage> }

const root = fileURLToPath(new URL('..', import.meta.url))
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as Lockfile
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Record<
  'dependencies' | 'devDependencies' | 'optionalDependencies',
  Record<string, string> | undefined
>

const KIT = '@wordspy/accounts'
const KIT_TARBALL = /^https:\/\/codeload\.github\.com\/m-parkhill\/wordspy-accounts-kit\/tar\.gz\/refs\/tags\/v(\d+\.\d+\.\d+)$/
const GIT_SPEC = /^(git\+|git:|github:|ssh:)/

describe('package-lock.json', () => {
  it('resolves no package from git (git+ssh, git+https, github:)', () => {
    const fromGit = Object.entries(lock.packages)
      .filter(([, entry]) => entry.resolved !== undefined && GIT_SPEC.test(entry.resolved))
      .map(([path, entry]) => `${path} -> ${entry.resolved}`)
    expect(fromGit).toEqual([])
  })

  it('declares no git dependencies in package.json', () => {
    const specs = [pkg.dependencies, pkg.devDependencies, pkg.optionalDependencies].flatMap((deps) =>
      Object.entries(deps ?? {}),
    )
    const fromGit = specs.filter(([, spec]) => GIT_SPEC.test(spec))
    expect(fromGit).toEqual([])
  })

  it(`installs ${KIT} from a release tag tarball with an integrity hash`, () => {
    const entry = lock.packages[`node_modules/${KIT}`]
    expect(entry, `${KIT} missing from the lockfile`).toBeDefined()
    const match = KIT_TARBALL.exec(entry.resolved ?? '')
    expect(match, `${KIT} resolved to ${entry.resolved}`).not.toBeNull()
    // The tag and the package's own version agree.
    expect(entry.version).toBe(match![1])
    expect(entry.integrity).toMatch(/^sha512-[A-Za-z0-9+/]+=*$/)
    expect(pkg.dependencies?.[KIT]).toBe(entry.resolved)
  })
})
