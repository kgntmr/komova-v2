/** Release family discovery, publish order, tag naming, and version planning. */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { officialClientBuildEnvironment, writeClientBuildRecord } from '../client-build-environment.ts'
import {
  EXPERIMENTAL_PACKAGE_NAME_EXCEPTIONS,
  EXPERIMENTAL_PACKAGE_NAME_PREFIX,
  isPublicExperimentalPackageDirectory,
  LEGACY_PREFIXED_EXPERIMENTAL_PACKAGE_DIRECTORIES,
} from '../experimental-package-policy.ts'
import { ON_DEMAND_BUNDLES } from '../../packages/util/official-bundles/src/bundles.ts'
import { releaseFamily, type ReleaseMember } from './families.ts'
import { compareVersions, nextVendorVersion, planPerPackage, planShared } from './bump.ts'

/**
 * A release member standing in for a manifest on disk.
 * @param directory - repository-relative package directory.
 * @param name - package name.
 * @param manifest - manifest fields the subject reads.
 * @returns The member.
 */
function member(directory: string, name: string, manifest: Record<string, unknown> = {}): ReleaseMember {
  return { directory, name, version: '0.0.1', manifest }
}

const roots: string[] = []

function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function buildFixture(environment: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'kmv-release-build-'))
  roots.push(root)
  write(join(root, 'package.json'), `${JSON.stringify({ version: environment.KMV_CLIENT_VERSION ?? '0.0.1' })}\n`)
  write(join(root, 'apps/web/dist/index.html'), '<main></main>')
  write(join(root, 'packages/client/example/lib/client.js'), 'module.exports = {}\n')
  writeClientBuildRecord(root, environment)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
  vi.unstubAllEnvs()
})

describe('release families', () => {
  it('publishes every public experimental package under its declared name in manifest path order', () => {
    const expected = [
      ...Object.keys(EXPERIMENTAL_PACKAGE_NAME_EXCEPTIONS),
      ...LEGACY_PREFIXED_EXPERIMENTAL_PACKAGE_DIRECTORIES,
    ]
      .filter(directory => isPublicExperimentalPackageDirectory(directory))
      .map(directory => `${directory}/package.json`)
      .sort()
      .map((path) => {
        const directory = dirname(path)
        const name = EXPERIMENTAL_PACKAGE_NAME_EXCEPTIONS[directory]
          ?? `${EXPERIMENTAL_PACKAGE_NAME_PREFIX}${basename(directory)}`
        return { directory, name }
      })

    const members = releaseFamily('kmv').members(resolve(import.meta.dirname, '../..'))
    expect(members
      .filter(member => member.directory.startsWith('packages/experimental/'))
      .map(({ directory, name }) => ({ directory, name }))).toEqual(expected)
  })

  it('excludes private applications from the publish set', () => {
    const root = mkdtempSync(join(tmpdir(), 'kmv-release-private-'))
    roots.push(root)
    write(join(root, 'apps/public/package.json'), '{"name":"@komova/kmv-public","version":"0.0.1"}\n')
    write(join(root, 'apps/private/package.json'), '{"name":"@komova/kmv-private","version":"0.0.1","private":true}\n')

    expect(releaseFamily('kmv').members(root).map(entry => entry.name)).toEqual(['@komova/kmv-public'])
  })

  it('publishes unlisted experimental packages while retaining private exclusions', () => {
    const root = mkdtempSync(join(tmpdir(), 'kmv-release-experimental-'))
    roots.push(root)
    write(join(root, 'packages/experimental/prototype/package.json'), JSON.stringify({
      name: '@komova/kmv-experimental-prototype',
      version: '0.0.1',
      publishConfig: { access: 'public' },
    }))
    write(join(root, 'packages/experimental/inspector/package.json'), JSON.stringify({
      name: '@komova/kmv-experimental-inspector',
      version: '0.0.1',
      private: true,
    }))

    expect(releaseFamily('kmv').members(root).map(entry => entry.name)).toEqual([
      '@komova/kmv-experimental-prototype',
    ])
  })

  it('bumps private kmv workspaces without adding release tags', () => {
    const root = mkdtempSync(join(tmpdir(), 'kmv-release-version-'))
    roots.push(root)
    write(join(root, 'package.json'), '{"version":"0.0.1"}\n')
    write(join(root, 'apps/desktop/package.json'), '{"version":"0.0.1","private":true}\n')
    write(join(root, 'packages/experimental/prototype/package.json'), '{"version":"0.0.1","private":true}\n')
    write(join(root, 'packages/core/unselected/package.json'), '{"version":"0.0.1"}\n')

    const kmv = releaseFamily('kmv')
    const published = member('packages/core/published', '@komova/kmv-published')
    const { planned } = planShared(kmv, root, [published], '0.0.2')

    expect(planned.map(entry => ({ path: entry.manifestPath, tag: entry.tag }))).toEqual([
      { path: 'package.json', tag: undefined },
      { path: 'packages/core/published/package.json', tag: 'kmv-v0.0.2' },
      { path: 'apps/desktop/package.json', tag: undefined },
      { path: 'packages/experimental/prototype/package.json', tag: undefined },
    ])
  })

  it.each(['0.0.2-alpha.1', '0.0.2-canary.1', '0.0.2-rc.1'])(
    'accepts the explicit kmv prerelease version %s',
    (version) => {
      const root = mkdtempSync(join(tmpdir(), 'kmv-release-prerelease-'))
      roots.push(root)
      write(join(root, 'package.json'), '{"version":"0.0.1"}\n')

      const kmv = releaseFamily('kmv')
      const published = member('packages/core/published', '@komova/kmv-published')
      const plan = planShared(kmv, root, [published], version)

      expect(plan.version).toBe(version)
      expect(plan.planned[1]?.tag).toBe(`kmv-v${version}`)
    },
  )

  it('names one tag for the whole kmv family and one per vendored package', () => {
    const kmv = releaseFamily('kmv')
    const vendor = releaseFamily('vendor')
    const cli = member('apps/cli', '@komova/kmv')
    const cordis = { ...member('vendor/cordis', '@komova/cordis'), version: '4.0.1' }

    expect(kmv.tagFor(cli)).toBe('kmv-v0.0.1')
    expect(vendor.tagFor(cordis)).toBe('vendor-cordis-v4.0.1')
    // The prefix is constructed, not recovered from a tag: a version with a
    // hyphen would defeat any suffix-stripping.
    expect(vendor.tagPrefixFor({ ...cordis, version: '4.0.0-rc.7' })).toBe('vendor-cordis-v')
    expect(vendor.tagFor({ ...cordis, version: '4.0.0-rc.7' })).toBe('vendor-cordis-v4.0.0-rc.7')
  })

  it('assigns alpha and canary dist-tags only to kmv releases', () => {
    const kmv = releaseFamily('kmv')
    const vendor = releaseFamily('vendor')

    expect(kmv.distTagForVersion('0.0.2-alpha.1')).toBe('alpha')
    expect(kmv.distTagForVersion('0.0.2-canary.1')).toBe('canary')
    expect(kmv.distTagForVersion('0.0.2-rc.1')).toBe('next')
    expect(kmv.distTagForVersion('0.0.2')).toBeUndefined()
    expect(vendor.distTagForVersion('4.0.1-alpha.1')).toBe('next')
    expect(vendor.distTagForVersion('4.0.1-canary.1')).toBe('next')
  })

  it('rejects a family whose members disagree on the shared version', () => {
    const kmv = releaseFamily('kmv')
    const members = [member('apps/cli', '@komova/kmv'), { ...member('apps/web', '@komova/kmv-web-frontend'), version: '0.0.2' }]

    expect(() => { kmv.verifyVersions(members) }).toThrow(/must share one version/)
    expect(() => { kmv.verifyVersions([members[0]!]) }).not.toThrow()
  })

  it('accepts independent vendored versions and rejects an unpublishable one', () => {
    const vendor = releaseFamily('vendor')
    const members = [
      { ...member('vendor/cordis', '@komova/cordis'), version: '4.0.1' },
      { ...member('vendor/cosmokit', '@komova/cosmokit'), version: '1.8.2' },
    ]

    expect(() => { vendor.verifyVersions(members) }).not.toThrow()
    expect(() => { vendor.verifyVersions([{ ...members[0]!, version: 'latest' }]) }).toThrow(/unpublishable version/)
  })

  it('requires a current official client build only for kmv artifacts', () => {
    const kmv = releaseFamily('kmv')
    const vendor = releaseFamily('vendor')
    const officialEnvironment = officialClientBuildEnvironment(resolve(import.meta.dirname, '../..'))
    vi.stubEnv('KMV_CLIENT_COMMIT_HASH', officialEnvironment.KMV_CLIENT_COMMIT_HASH)
    const official = buildFixture(officialEnvironment)
    const defaultBuild = buildFixture({})
    const missing = join(defaultBuild, 'missing')
    write(join(missing, 'package.json'), `${JSON.stringify({ version: officialEnvironment.KMV_CLIENT_VERSION })}\n`)

    expect(() => { kmv.verifyBuildArtifacts(official) }).not.toThrow()
    expect(() => { kmv.verifyBuildArtifacts(defaultBuild) }).toThrow(/KMV_CLIENT_TITLE/)
    expect(() => { kmv.verifyBuildArtifacts(missing) }).toThrow(/record.*missing/)
    expect(() => { vendor.verifyBuildArtifacts(missing) }).not.toThrow()

    write(join(official, 'packages/client/example/lib/client.js'), 'module.exports = { changed: true }\n')
    expect(() => { kmv.verifyBuildArtifacts(official) }).toThrow(/artifacts differ/)
  })

  it('publishes a dependency before its consumer, and orders ties by name', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/consumer', '@komova/kmv-consumer', { dependencies: { '@komova/kmv-library': 'workspace:^' } }),
      member('packages/a/library', '@komova/kmv-library'),
      member('packages/a/zebra', '@komova/kmv-zebra'),
    ]

    expect(kmv.publishOrder(members).order.map(entry => entry.name)).toEqual([
      '@komova/kmv-library',
      '@komova/kmv-consumer',
      '@komova/kmv-zebra',
    ])
  })

  it('publishes on-demand catalog members before kmv without adding installed dependencies', () => {
    const kmv = member('apps/cli', '@komova/kmv')
    const providers = ON_DEMAND_BUNDLES.map(name => member(`packages/subagent/${name}`, name))
    const plan = releaseFamily('kmv').publishOrder([kmv, ...providers])
    expect(plan.order.map(entry => entry.name)).toEqual([...ON_DEMAND_BUNDLES.toSorted(), kmv.name])
    expect(kmv.manifest).toEqual({})
    expect(plan.droppedPeerEdges).toEqual([])
  })

  it('rejects an advertised provider missing from the public release family', () => {
    expect(() => releaseFamily('kmv').publishOrder([member('apps/cli', '@komova/kmv')]))
      .toThrow('Official catalog prerequisite')
  })

  it('keeps catalog prerequisites ahead of a kmv peer declaration', () => {
    const kmv = member('apps/cli', '@komova/kmv')
    const providers = ON_DEMAND_BUNDLES.map(name => member(`packages/subagent/${name}`, name, {
      peerDependencies: { '@komova/kmv': 'workspace:*' },
    }))
    const plan = releaseFamily('kmv').publishOrder([kmv, ...providers])
    expect(plan.order.map(entry => entry.name)).toEqual([...ON_DEMAND_BUNDLES.toSorted(), kmv.name])
    expect(plan.droppedPeerEdges).toEqual(ON_DEMAND_BUNDLES.toSorted().map(name => ({ consumer: name, peer: kmv.name })))
  })

  it.each(['dependencies', 'optionalDependencies', 'peerDependencies'])(
    'requires exact packed Komova %s while preserving external ranges', (section) => {
      const pkg = member('packages/example/provider', '@komova/kmv-provider')
      const family = releaseFamily('kmv')
      const manifest = { name: pkg.name, version: pkg.version, [section]: { '@komova/kmv-tools': pkg.version, external: '^4.0.0' } }
      expect(() => { family.validatePackedManifest(pkg, manifest) }).not.toThrow()
      for (const range of ['workspace:*', '^0.0.1', '~0.0.1', '0.0.2', '*']) {
        expect(() => { family.validatePackedManifest(pkg, { ...manifest, [section]: { '@komova/kmv-tools': range } }) })
          .toThrow(`packed ${section}.@komova/kmv-tools must equal`)
      }
    },
  )

  it('checks packed identities and preserves independent vendor versions', () => {
    const pkg = member('vendor/example', '@komova/example')
    const family = releaseFamily('vendor')
    expect(() => { family.validatePackedManifest(pkg, { name: pkg.name, version: pkg.version, dependencies: { '@komova/kmv-tools': '^4.0.0' } }) })
      .not.toThrow()
    expect(() => { family.validatePackedManifest(pkg, { name: '@komova/other', version: pkg.version }) }).toThrow('packed identity')
    expect(() => { family.validatePackedManifest(pkg, { name: pkg.name, version: '0.0.2' }) }).toThrow('packed identity')
  })

  it('reports a runtime dependency cycle instead of emitting an arbitrary order', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/left', '@komova/kmv-left', { dependencies: { '@komova/kmv-right': 'workspace:^' } }),
      member('packages/a/right', '@komova/kmv-right', { dependencies: { '@komova/kmv-left': 'workspace:^' } }),
    ]

    expect(() => { kmv.publishOrder(members) }).toThrow(/dependency cycle/)
  })

  it('publishes a peer before its consumer', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/consumer', '@komova/kmv-consumer', { peerDependencies: { '@komova/kmv-zebra': 'workspace:^' } }),
      member('packages/a/zebra', '@komova/kmv-zebra'),
    ]

    // Name order alone would place the consumer first; the peer edge moves it.
    expect(kmv.publishOrder(members).order.map(entry => entry.name)).toEqual([
      '@komova/kmv-zebra',
      '@komova/kmv-consumer',
    ])
  })

  it('orders around a peer cycle rather than refusing to publish, and reports the edge it dropped', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/left', '@komova/kmv-left', { peerDependencies: { '@komova/kmv-right': 'workspace:^' } }),
      member('packages/a/right', '@komova/kmv-right', { peerDependencies: { '@komova/kmv-left': 'workspace:^' } }),
    ]

    // Sibling packages declare each other as peers, and npm treats an unmet peer
    // as a warning, so this pair has to publish rather than fail the release.
    const plan = kmv.publishOrder(members)
    expect(plan.order.map(entry => entry.name)).toEqual([
      '@komova/kmv-right',
      '@komova/kmv-left',
    ])
    // One of the two edges has to give, and which one it is belongs in the log.
    expect(plan.droppedPeerEdges).toEqual([
      { consumer: '@komova/kmv-right', peer: '@komova/kmv-left' },
    ])
  })

  it('honours an install edge even when a peer cycle surrounds it', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/base', '@komova/kmv-base', { peerDependencies: { '@komova/kmv-consumer': 'workspace:^' } }),
      member('packages/a/consumer', '@komova/kmv-consumer', {
        dependencies: { '@komova/kmv-base': 'workspace:^' },
        peerDependencies: { '@komova/kmv-base': 'workspace:^' },
      }),
    ]

    // The install edge is absolute: base publishes first, and the peer edge that
    // would reverse it is the one dropped.
    const plan = kmv.publishOrder(members)
    expect(plan.order.map(entry => entry.name)).toEqual([
      '@komova/kmv-base',
      '@komova/kmv-consumer',
    ])
    expect(plan.droppedPeerEdges).toEqual([
      { consumer: '@komova/kmv-base', peer: '@komova/kmv-consumer' },
    ])
  })

  it('refuses an order that would publish a consumer before a dependency it installs', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/alpha', '@komova/kmv-alpha', { peerDependencies: { '@komova/kmv-bravo': 'workspace:^' } }),
      member('packages/a/bravo', '@komova/kmv-bravo', { peerDependencies: { '@komova/kmv-charlie': 'workspace:^' } }),
      member('packages/a/charlie', '@komova/kmv-charlie', { dependencies: { '@komova/kmv-alpha': 'workspace:^' } }),
    ]

    // A cycle of two peer edges closed by one install edge: dropping a peer edge
    // would order this, and the traversal drops the install edge instead. That
    // order would publish charlie before the alpha it installs, so it is refused
    // here rather than published.
    expect(() => { kmv.publishOrder(members) }).toThrow(/no publish order honours @komova\/kmv-charlie -> @komova\/kmv-alpha/)
  })

  it('ignores devDependencies when ordering', () => {
    const kmv = releaseFamily('kmv')
    const members = [
      member('packages/a/alpha', '@komova/kmv-alpha', { devDependencies: { '@komova/kmv-zebra': 'workspace:^' } }),
      member('packages/a/zebra', '@komova/kmv-zebra'),
    ]

    // A dev dependency is absent from the published package, so it must not move
    // the consumer behind it.
    expect(kmv.publishOrder(members).order.map(entry => entry.name)).toEqual([
      '@komova/kmv-alpha',
      '@komova/kmv-zebra',
    ])
  })

  it('accepts Komova payload and keeps upstream payloads for vendored packages', () => {
    const kmv = releaseFamily('kmv')
    const vendor = releaseFamily('vendor')
    const komova = member('packages/a/library', '@komova/kmv-library')
    const vendored = member('vendor/cordis', '@komova/cordis')

    expect(() => { kmv.validatePayload(komova, ['package/lib/index.js', 'package/lib/index.js.map', 'package/src/index.ts']) }).not.toThrow()
    expect(() => { vendor.validatePayload(vendored, ['package/lib/index.js', 'package/src/index.ts']) }).not.toThrow()
    expect(() => { vendor.validatePayload(vendored, []) }).toThrow(/empty tarball/)
  })

  it('requires the installed package payload the build stages', () => {
    const kmv = releaseFamily('kmv')
    const installed = member('apps/cli', '@komova/kmv')

    expect(() => { kmv.validatePayload(installed, ['package/lib/index.js', 'package/src/bin.ts']) })
      .toThrow(/@komova\/kmv packed no documentation/)
    expect(() => { kmv.validatePayload(installed, ['package/lib/index.js', 'package/docs/guide.md', 'package/src/bin.ts']) })
      .toThrow(/@komova\/kmv packed no upgrade guide index/)
    const docs = ['package/docs/guide.md', 'package/docs/upgrade-guide/README.md']
    expect(() => { kmv.validatePayload(installed, ['package/lib/index.js', ...docs]) })
      .toThrow(/@komova\/kmv packed no source/)
    expect(() => { kmv.validatePayload(installed, ['package/lib/index.js', ...docs, 'package/src/bin.ts']) })
      .not.toThrow()
  })

  it('requires a staged documentation tree only for the family that publishes it', () => {
    expect(releaseFamily('kmv').requiresStagedKmvDocs).toBe(true)
    expect(releaseFamily('vendor').requiresStagedKmvDocs).toBe(false)
  })

  it('drives the installed entry only for the family that publishes one', () => {
    expect(releaseFamily('kmv').installedEntry).toEqual({ packageName: '@komova/kmv', binPath: 'lib/bin.js' })
    expect(releaseFamily('vendor').installedEntry).toBeUndefined()
  })

  it('rejects an unknown family identifier', () => {
    expect(() => { releaseFamily('native') }).toThrow(/unknown release family/)
  })
})

describe('vendored version baseline', () => {
  it('drops an upstream prerelease segment and increments the patch', () => {
    expect(nextVendorVersion('4.0.0-rc.7', undefined)).toBe('4.0.1')
    expect(nextVendorVersion('1.0.0-rc.5', undefined)).toBe('1.0.1')
    expect(nextVendorVersion('1.8.1', undefined)).toBe('1.8.2')
  })

  it('increments from the last published version when a re-sync restored a lower one', () => {
    // Upstream moved rc.7 -> rc.8 after this repository published 4.0.1;
    // incrementing the manifest alone would name 4.0.1 a second time.
    expect(nextVendorVersion('4.0.0-rc.8', '4.0.1')).toBe('4.0.2')
    expect(nextVendorVersion('4.1.0', '4.0.1')).toBe('4.1.1')
  })

  it('appends a rehearsal prerelease without consuming its release numbers', () => {
    // A rehearsal burns 4.0.1-rc.1 and leaves 4.0.1 free, so the stable release
    // that follows takes those same numbers instead of skipping to 4.0.2.
    expect(nextVendorVersion('4.0.0-rc.7', undefined, 'rc.1')).toBe('4.0.1-rc.1')
    expect(nextVendorVersion('4.0.0-rc.7', '4.0.1-rc.1', 'rc.2')).toBe('4.0.1-rc.2')
    expect(nextVendorVersion('4.0.0-rc.7', '4.0.1-rc.1')).toBe('4.0.1')
    expect(nextVendorVersion('4.0.0-rc.7', '4.0.1')).toBe('4.0.2')
  })

  it('reads every member at the last Cordis release tag, not at its own tags', () => {
    const root = mkdtempSync(join(tmpdir(), 'kmv-release-vendor-'))
    roots.push(root)
    const git = (...args: string[]) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args])
    const manifest = (directory: string, name: string, version: string) => {
      write(join(root, directory, 'package.json'), `${JSON.stringify({ name, version })}\n`)
    }
    git('init', '-q')
    manifest('vendor/cordis', '@komova/cordis', '4.2.0-alpha.1')
    manifest('vendor/cosmokit', '@komova/cosmokit', '1.10.0-alpha.1')
    git('add', '-A')
    git('commit', '-q', '-m', 'release')
    // Only the Cordis tag marks the release; cosmokit's own newest tag is older.
    git('tag', 'vendor-cordis-v4.2.0-alpha.1')
    git('tag', 'vendor-cosmokit-v1.8.6-alpha.2')
    manifest('vendor/im/core', '@komova/cordis-plugin-im-core', '5.0.0-alpha.0')
    git('add', '-A')
    git('commit', '-q', '-m', 'add im')

    const members = releaseFamily('vendor').members(root)
    const planned = planPerPackage(releaseFamily('vendor'), root, members, 'alpha.2')

    expect(planned.map(entry => [entry.label, entry.to])).toEqual([
      ['vendor/cordis', '4.2.0-alpha.2'],
      ['vendor/cosmokit', '1.10.0-alpha.2'],
      ['vendor/im/core', '5.0.1-alpha.2'],
    ])
  })
})

describe('version precedence', () => {
  it('orders alpha, canary, and release-candidate versions by semver precedence', () => {
    expect(compareVersions('4.0.1-alpha.1', '4.0.1-canary.1')).toBeLessThan(0)
    expect(compareVersions('4.0.1-canary.1', '4.0.1-rc.1')).toBeLessThan(0)
    expect(compareVersions('4.0.1-rc.1', '4.0.1')).toBeLessThan(0)
  })

  it('ranks a release above the prerelease it follows', () => {
    // git --sort=v:refname disagrees, placing 4.0.1-rc.1 above 4.0.1, which is
    // why the newest published version is chosen here rather than by git.
    expect(compareVersions('4.0.1', '4.0.1-rc.1')).toBeGreaterThan(0)
    expect(compareVersions('4.0.1-rc.1', '4.0.1')).toBeLessThan(0)
  })

  it('compares numeric prerelease fields numerically', () => {
    expect(compareVersions('4.0.1-rc.10', '4.0.1-rc.1')).toBeGreaterThan(0)
    expect(compareVersions('4.0.1-rc.2', '4.0.1-rc.10')).toBeLessThan(0)
  })

  it('ranks a numeric field below an alphanumeric one, and a shorter list below a longer', () => {
    expect(compareVersions('4.0.1-1', '4.0.1-alpha')).toBeLessThan(0)
    expect(compareVersions('4.0.1-rc', '4.0.1-rc.1')).toBeLessThan(0)
    expect(compareVersions('4.0.2', '4.0.1')).toBeGreaterThan(0)
    expect(compareVersions('4.0.1-rc.1', '4.0.1-rc.1')).toBe(0)
  })
})
