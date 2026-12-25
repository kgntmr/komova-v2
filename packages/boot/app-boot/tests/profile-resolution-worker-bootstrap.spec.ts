/** Worker bootstrap installs only the resolution inherited from its parent. */

import { beforeEach, expect, it, vi } from 'vitest'
import type { RuntimeResolution } from '../src/profile.ts'

const komova = vi.hoisted(() => ({
  data: undefined as {
    resolution: RuntimeResolution
  } | undefined,
  install: vi.fn(),
}))

vi.mock('node:worker_threads', () => ({
  getEnvironmentData: () => komova.data,
}))

vi.mock('../src/profile-resolution/resolver.ts', () => ({
  installRuntimeInterception: komova.install,
}))

beforeEach(() => {
  komova.data = undefined
  komova.install.mockReset()
  vi.resetModules()
})

it('does nothing without inherited profile resolution data', async () => {
  await import('../src/profile-resolution/worker-bootstrap.ts')
  expect(komova.install).not.toHaveBeenCalled()
})

it('installs the inherited resolution', async () => {
  const resolution: RuntimeResolution = {
    profilesDir: '/profiles',
    profileDir: '/profiles/test',
    localPackageNames: [],
    linkedRoots: [],
    entries: [],
  }
  komova.data = { resolution }
  await import('../src/profile-resolution/worker-bootstrap.ts')
  expect(komova.install).toHaveBeenCalledWith(resolution)
})
