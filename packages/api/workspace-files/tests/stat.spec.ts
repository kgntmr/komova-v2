/** The `stat` endpoint: the same gates as `read`, answering identity and freshness without content. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdir, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { FsVersion } from '@komova/kmv-fs'
import { brandString } from '@komova/kmv-brand'
import { failureOf, openWorkspace, signal, type Komova } from './komova.ts'

let komova: Komova

beforeEach(async () => {
  komova = await openWorkspace('kmv-workspace-files-stat-')
})

afterEach(async () => {
  await komova.dispose()
})

describe('workspaceFiles.stat', () => {
  it('returns the absolute path, a version, and the byte size', async () => {
    await writeFile(join(komova.workspace, 'notes.txt'), 'hello\n', 'utf8')
    const result = await komova.endpoint().stat(komova.scope, 'notes.txt', signal())
    expect(result.absolutePath).toBe(komova.ctx.fs.processPath(await komova.ctx.fs.resolve(join(komova.workspace, 'notes.txt'))))
    expect(result.version.length).toBeGreaterThan(0)
    expect(result.bytes).toBe(6)
  })

  it('answers with the version a read of the same file reports, and a new one after a write', async () => {
    const path = join(komova.workspace, 'notes.txt')
    await writeFile(path, 'one\n', 'utf8')
    const endpoint = komova.endpoint()
    const before = await endpoint.stat(komova.scope, 'notes.txt', signal())
    const page = await endpoint.read(komova.scope, 'notes.txt', {}, signal())
    expect(page.version).toBe(before.version)
    await writeFile(path, 'one\ntwo\n', 'utf8')
    const after = await endpoint.stat(komova.scope, 'notes.txt', signal())
    expect(after.version).not.toBe(before.version)
    expect(after.bytes).toBe(8)
  })

  it('rejects under a signal the caller already aborted, before any path resolves', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(komova.endpoint().stat(komova.scope, 'notes.txt', controller.signal)).rejects.toThrow()
  })

  it('resolves the workspace root and then the file under the caller\'s signal', async () => {
    await writeFile(join(komova.workspace, 'notes.txt'), 'hello\n', 'utf8')
    const fs = komova.ctx.fs
    const original = fs.resolve.bind(fs)
    const spy = vi.spyOn(fs, 'resolve').mockImplementation((path, opts) => original(path, opts))
    const controller = new AbortController()
    await komova.endpoint().stat(komova.scope, 'notes.txt', controller.signal)
    expect(spy.mock.calls.map(([, opts]) => opts?.signal)).toEqual([controller.signal, controller.signal])
    spy.mockRestore()
  })

  it('omits bytes when the backend reports no size', async () => {
    await writeFile(join(komova.workspace, 'notes.txt'), 'hello\n', 'utf8')
    vi.spyOn(komova.ctx.fs, 'stat').mockResolvedValue({ version: brandString<FsVersion>('v-sizeless'), type: 'file' })
    const result = await komova.endpoint().stat(komova.scope, 'notes.txt', signal())
    expect(result).toEqual({ absolutePath: result.absolutePath, version: 'v-sizeless' })
  })

  it('accepts outside files and refuses symlinks, directories, missing and empty paths', async () => {
    await writeFile(join(komova.outside, 'secret.txt'), 'no', 'utf8')
    await symlink(join(komova.outside, 'secret.txt'), join(komova.workspace, 'link.txt'))
    await mkdir(join(komova.workspace, 'src'))
    const endpoint = komova.endpoint()
    expect(await failureOf(endpoint.stat(komova.scope, 'link.txt', signal()))).toMatchObject({
      code: 'workspace-file/not-regular-file',
      details: { kind: 'symlink' },
    })
    expect((await failureOf(endpoint.stat(komova.scope, 'src', signal()))).details).toMatchObject({ kind: 'directory' })
    expect(await endpoint.stat(komova.scope, join(komova.outside, 'secret.txt'), signal())).toMatchObject({ bytes: 2 })
    expect((await failureOf(endpoint.stat(komova.scope, 'nope.txt', signal()))).code).toBe('workspace-file/not-found')
    expect((await failureOf(endpoint.stat(komova.scope, '', signal()))).code).toBe('gateway/bad-request')
  })
})
