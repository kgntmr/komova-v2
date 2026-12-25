/**
 * REAL-composition proof: the shipped YAML rows (session store, local
 * subprocess runtime, workspace-changes) boot through the vendored Loader and
 * a logged turn ends with its recorded changes.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import Include from '@komova/cordis-plugin-include'
import { type SessionId } from '@komova/kmv-session'
import SessionStore from '@komova/kmv-session-store'
import LocalSubprocessRuntime from '@komova/kmv-subprocess-local'
import LocalFileSystem from '@komova/kmv-fs-local'
import * as WorkspaceChangesPlugin from '@komova/kmv-workspace-changes'
import { createLiveSession, MemorySessionDataService } from '@komova/kmv-agent-loop-testkit'
import { changes, endTurn, git, startTurn, toolCall } from './support.ts'
import { brandString } from '@komova/kmv-brand'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

describe('real Loader composition', () => {
  it('loads the shipped rows and records a turn’s changes', async () => {
    root = await mkdtemp(join(tmpdir(), 'kmv-workspace-changes-loader-'))
    const cwd = join(root, 'ws')
    await writeFile(join(root, 'cordis.yml'), [
      "- name: '@komova/kmv-session-store'",
      "- name: '@komova/kmv-subprocess-local'",
      "- name: '@komova/kmv-fs-local'",
      "- name: '@komova/kmv-workspace-changes'",
      '',
    ].join('\n'))
    context = new Context()
    context.baseUrl = `${pathToFileURL(root).href}/`
    await context.plugin(Loader)
    context.loader.builtins.include = Include
    const modules = new Map<string, unknown>([
      ['@komova/kmv-session-store', SessionStore],
      ['@komova/kmv-subprocess-local', LocalSubprocessRuntime],
      ['@komova/kmv-fs-local', LocalFileSystem],
      ['@komova/kmv-workspace-changes', WorkspaceChangesPlugin],
    ])
    context.loader.internal = {
      version: 'v2',
      async import(specifier: string) {
        if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
        return modules.get(specifier)
      },
    } as unknown as NonNullable<typeof context.loader.internal>
    await context.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(join(root, 'cordis.yml')).href } })
    await context.loader.await()
    await context.plugin(MemorySessionDataService)
    const unloaded = [...context.loader.entries()]
      .filter(entry => entry.fiber === undefined && !entry.disabled)
      .map(entry => entry.options.name)
    expect(unloaded).toEqual([])

    await writeFile(join(root, 'placeholder'), '')
    await rm(cwd, { recursive: true, force: true })
    git(root, 'init', '-q', cwd)
    await writeFile(join(cwd, 'tracked.txt'), 'one\n')
    git(cwd, 'add', '-A'); git(cwd, 'commit', '-q', '-m', 'init')
    const session = await createLiveSession(context, { id: brandString<SessionId>('composed'), meta: { cwd } })
    startTurn(session, 1)
    await context.waterfall('tools/pre-execute', { agent: { session } } as never, () => Promise.resolve(undefined as never))
    await writeFile(join(cwd, 'tracked.txt'), 'one\ntwo\n')
    toolCall(session, 1, 'bash', { command: 'x' })
    endTurn(session, 1)
    await context.waterfall('tools/pre-execute', { agent: { session } } as never, () => Promise.resolve(undefined as never))
    const [recorded, ...rest] = changes(context, session)
    expect(rest).toEqual([])
    expect(recorded).toEqual({
      turn: 1, cwd, total: 1, added: 1, deleted: 0,
      files: [{ path: 'tracked.txt', display: 'tracked.txt', added: 1, deleted: 0 }],
      snapshot: { before: expect.stringMatching(/^[0-9a-f]+$/) as string, after: expect.stringMatching(/^[0-9a-f]+$/) as string },
    })
  })
})
