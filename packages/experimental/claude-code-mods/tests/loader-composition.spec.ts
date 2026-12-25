/** Real Loader composition: the bridge mounted from a cordis.yml row beside the shipped core plugins. */

import * as NativeToolRegistry from '@komova/kmv-tool-registry-native'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'
import { Context } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import Include from '@komova/cordis-plugin-include'
import AgentRegistry from '@komova/kmv-agent'
import AgentLoop from '@komova/kmv-agent-loop'
import CommandRuntime from '@komova/kmv-commands'
import LocalFileSystem from '@komova/kmv-fs-local'
import WorkingDirectory from '@komova/kmv-working-directory'
import LlmRuntime, { createUserMessage } from '@komova/kmv-llm'
import { type SessionId } from '@komova/kmv-session'
import SessionStore from '@komova/kmv-session-store'
import PersistedSessionDataService from '@komova/kmv-session-data-persisted'
import SessionProjectionRegistry from '@komova/kmv-session-projection'
import SystemPrompt from '@komova/kmv-system-prompt'
import ToolRuntime from '@komova/kmv-tools'
import { defineContentToolFixture } from '@komova/kmv-tool-testkit'
import * as ClaudeCodeMods from '../src/index.ts'
import { MockAdapter, textResponse, toolCallResponse } from '../../../core/agent-loop/tests/mock-adapter.ts'
import { brandString } from '@komova/kmv-brand'

// Keep workspace imports in Vitest's source graph even when the config has a package scope.
vi.mock('@komova/cordis-plugin-loader/src/resolve.ts', () => ({ createResolve: () => undefined }))

const FIXTURES = resolve(import.meta.dirname, 'fixtures')

let ctx: Context | undefined
let root: string | undefined

afterEach(async () => {
  await ctx?.fiber.dispose()
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  ctx = undefined
  root = undefined
})

it('loads from cordis.yml, counts the model\'s tool calls, and answers /tally through the composed command registry', async () => {
  root = await mkdtemp(join(tmpdir(), 'kmv-cc-mods-composition-'))
  await writeFile(join(root, 'package.json'), JSON.stringify({ type: 'module' }))
  const configPath = join(root, 'cordis.yml')
  const modules = new Map<string, unknown>([
    ['@komova/kmv-llm', LlmRuntime],
    ['@komova/kmv-session-store', SessionStore],
    ['@komova/kmv-session-data-persisted', PersistedSessionDataService],
    ['@komova/kmv-session-projection', SessionProjectionRegistry],

    ['@komova/kmv-system-prompt', SystemPrompt],
    ['@komova/kmv-fs-local', LocalFileSystem],
    ['@komova/kmv-working-directory', WorkingDirectory],
    ['@komova/kmv-tools', ToolRuntime],
    ['@komova/kmv-tool-registry-native', NativeToolRegistry],
    ['@komova/kmv-agent', AgentRegistry],
    ['@komova/kmv-agent-loop', AgentLoop],
    ['@komova/kmv-commands', CommandRuntime],
    ['@komova/kmv-experimental-claude-code-mods', ClaudeCodeMods],
  ])
  // A mod is a plugin like any other: here the tutorial mod's `defineMod` wrapper, mounted by file URL after the bridge.
  const firstMod = pathToFileURL(resolve(FIXTURES, 'first-mod.ts')).href
  await writeFile(configPath, [
    ...[...modules.keys()].map(name => `- name: '${name}'`),
    `- name: '${firstMod}'`,
    '  config:',
    '    greeting: The model made',
  ].join('\n') + '\n')

  const context = ctx = new Context()
  context.baseUrl = pathToFileURL(root).href + '/'
  await context.plugin(Loader)
  context.loader.builtins.include = Include
  context.loader.internal = undefined
  await context.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(configPath).href } })
  await context.loader.await()
  for (const entry of context.loader.entries()) await entry.fiber?.await()

  const adapter = new MockAdapter([toolCallResponse('c1', 'echo', { command: 'ls' }), textResponse('listed')])
  context.llm.registerAdapter(['mock'], adapter)
  context.tools.register(defineContentToolFixture({
    name: 'echo', description: 'echo', parameters: { command: { type: 'string' } },
    async execute(args) { return [{ type: 'text', text: `ran ${args.command}` }] },
  }))
  const agent = await context.agentLoop.create(brandString<SessionId>('composed'), { provider: 'mock', model: 'mock' })
  expect(context.commands.list(agent).map(command => command.name)).toEqual(['tally'])
  agent.followup(createUserMessage({ content: [{ type: 'text', text: 'list the files here' }], source: { kind: 'user' } }))
  await agent.whenIdle()
  expect(adapter.requests).toHaveLength(2)
  const run = await context.commands.execute(agent, '/tally', [], new AbortController().signal)
  expect(run?.result).toEqual({ kind: 'success', text: 'first-mod: The model made 1 tool calls since this mod loaded' })
})
