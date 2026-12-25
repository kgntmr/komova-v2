import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AGENTS_HOME_DIR_NAME,
  DEFAULT_AGENTS_HOME_DISPLAY,
  DEFAULT_KMV_HOME_DISPLAY,
  KMV_HOME_DIR_NAME,
  agentsHomeDisplay,
  canonicalizeWatchPath,
  defaultAgentsHome,
  defaultKmvHome,
  kmvCachePath,
  kmvHomeDisplay,
  kmvHomePath,
  kmvPath,
  expandHomePath,
  resolveAgentsHome,
  resolveKmvHome,
} from '@komova/kmv-home-paths'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('kmv path helpers', () => {
  it('owns the shared default Komova home directory name', () => {
    expect(KMV_HOME_DIR_NAME).toBe('.kmv')
    expect(DEFAULT_KMV_HOME_DISPLAY).toBe('~/.kmv')
    expect(defaultKmvHome()).toBe(join(homedir(), '.kmv'))
  })

  it('expands tilde paths without changing non-tilde paths', () => {
    expect(expandHomePath('~')).toBe(homedir())
    expect(expandHomePath('~/.kmv')).toBe(join(homedir(), '.kmv'))
    expect(expandHomePath('~\\.kmv')).toBe(join(homedir(), '.kmv'))
    expect(expandHomePath('/tmp/.kmv')).toBe('/tmp/.kmv')
    expect(expandHomePath('~other/.kmv')).toBe('~other/.kmv')
  })

  it('resolves explicit path before KMV_HOME and the default', () => {
    const envHome = join(homedir(), 'env-kmv')

    expect(resolveKmvHome('/tmp/explicit-kmv', { KMV_HOME: '~/env-kmv' })).toBe(resolve('/tmp/explicit-kmv'))
    expect(resolveKmvHome(undefined, { KMV_HOME: '~/env-kmv' })).toBe(envHome)
    expect(resolveKmvHome(undefined, {})).toBe(defaultKmvHome())
  })

  it('treats an empty or whitespace-only KMV_HOME as unset', () => {
    expect(resolveKmvHome(undefined, { KMV_HOME: '' })).toBe(defaultKmvHome())
    expect(resolveKmvHome(undefined, { KMV_HOME: '   ' })).toBe(defaultKmvHome())
  })

  it('joins child segments onto the resolved KMV_HOME', () => {
    vi.stubEnv('KMV_HOME', '~/env-kmv')
    expect(kmvHomePath()).toBe(join(homedir(), 'env-kmv'))
    expect(kmvHomePath('storages', 'cache')).toBe(join(homedir(), 'env-kmv', 'storages', 'cache'))
  })

  it('labels a resolved home by whether it is the default root', () => {
    expect(kmvHomeDisplay(resolve(defaultKmvHome()))).toBe('~/.kmv')
    expect(kmvHomeDisplay('/some/other/root')).toBe('$KMV_HOME')
  })

  it('owns the shared default agents home directory name', () => {
    expect(AGENTS_HOME_DIR_NAME).toBe('.agents')
    expect(DEFAULT_AGENTS_HOME_DISPLAY).toBe('~/.agents')
    expect(defaultAgentsHome()).toBe(join(homedir(), '.agents'))
  })

  it('resolves an explicit agents home before KMV_AGENTS_HOME and the default', () => {
    const envHome = join(homedir(), 'env-agents')

    expect(resolveAgentsHome('/tmp/explicit-agents', { KMV_AGENTS_HOME: '~/env-agents' })).toBe(resolve('/tmp/explicit-agents'))
    expect(resolveAgentsHome(undefined, { KMV_AGENTS_HOME: '~/env-agents' })).toBe(envHome)
    expect(resolveAgentsHome(undefined, {})).toBe(defaultAgentsHome())
  })

  it('treats an empty or whitespace-only KMV_AGENTS_HOME as unset', () => {
    expect(resolveAgentsHome(undefined, { KMV_AGENTS_HOME: '' })).toBe(defaultAgentsHome())
    expect(resolveAgentsHome(undefined, { KMV_AGENTS_HOME: '   ' })).toBe(defaultAgentsHome())
  })

  it('labels a resolved agents home by whether it is the default root', () => {
    expect(agentsHomeDisplay(resolve(defaultAgentsHome()))).toBe('~/.agents')
    expect(agentsHomeDisplay('/some/other/root')).toBe('$KMV_AGENTS_HOME')
  })

  it.each([
    [undefined, join(homedir(), '.kmv')],
    ['', join(homedir(), '.kmv')],
    ['   ', join(homedir(), '.kmv')],
    ['~/env-kmv', join(homedir(), 'env-kmv')],
    ['./relative-kmv', resolve('./relative-kmv')],
  ] as const)('resolves cache paths with KMV_HOME=%j', (home, expectedHome) => {
    vi.stubEnv('KMV_HOME', home)
    try {
      expect(kmvCachePath()).toBe(join(expectedHome, 'cache'))
      expect(kmvCachePath('models', 'index.json')).toBe(join(expectedHome, 'cache', 'models', 'index.json'))
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('resolves configured cache homes before the environment', () => {
    vi.stubEnv('KMV_HOME', '~/env-kmv')
    try {
      expect(kmvCachePath({ kmvHome: '~/explicit-kmv' })).toBe(join(homedir(), 'explicit-kmv', 'cache'))
      expect(kmvCachePath({ kmvHome: './explicit-kmv' }, 'attachments', 'request-images'))
        .toBe(resolve('./explicit-kmv/cache/attachments/request-images'))
      expect(kmvCachePath({}, 'attachments')).toBe(join(homedir(), 'env-kmv', 'cache', 'attachments'))
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it.each([
    [undefined, join(homedir(), '.kmv')],
    ['', join(homedir(), '.kmv')],
    ['~/env-kmv', join(homedir(), 'env-kmv')],
    ['./relative-kmv', resolve('./relative-kmv')],
  ] as const)('resolves category paths with KMV_HOME=%j', (home, expectedHome) => {
    vi.stubEnv('KMV_HOME', home)
    for (const category of ['config', 'data', 'state', 'cache', 'backup'] as const) {
      expect(kmvPath(category)).toBe(join(expectedHome, category))
      expect(kmvPath(category, 'owner', 'file.json')).toBe(join(expectedHome, category, 'owner', 'file.json'))
    }
  })

  it('resolves a configured category home before the environment', () => {
    vi.stubEnv('KMV_HOME', '~/env-kmv')
    expect(kmvPath({ category: 'state', kmvHome: '~/explicit-kmv' }, 'logs')).toBe(join(homedir(), 'explicit-kmv', 'state', 'logs'))
    expect(kmvPath({ category: 'data', kmvHome: undefined })).toBe(join(homedir(), 'env-kmv', 'data'))
  })

  it('canonicalizes a watcher ancestor while preserving a missing suffix', async () => {
    const root = await mkdtemp(join(tmpdir(), 'kmv-watch-path-'))
    const target = join(root, 'target')
    const alias = join(root, 'alias')
    try {
      await mkdir(target)
      await symlink(target, alias, process.platform === 'win32' ? 'junction' : 'dir')
      await expect(canonicalizeWatchPath(alias)).resolves.toBe(await realpath(target))
      await expect(canonicalizeWatchPath(join(alias, 'later', 'config.yml'))).resolves.toBe(
        join(await realpath(target), 'later', 'config.yml'),
      )
      const file = join(root, 'file')
      await writeFile(file, 'not a directory')
      await expect(canonicalizeWatchPath(join(file, 'child'))).rejects.toMatchObject({ code: 'ENOTDIR' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
