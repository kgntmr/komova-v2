import { executeToolFixture } from '@komova/kmv-tool-testkit'
// Proves `allowParallelInProgress` is real configurability and not a constant:
// the flag is set in a cordis.yml booted through the real Loader, and both faces
// it controls — the model-facing description and the accepted input — follow it.
import * as NativeToolRegistry from '@komova/kmv-tool-registry-native'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { Context } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import Include from '@komova/cordis-plugin-include'
import { brandString } from '@komova/kmv-brand'
import type { ToolCallId } from '@komova/kmv-llm/types'
import { type SessionId } from '@komova/kmv-session'
import AgentRegistry from '@komova/kmv-agent'
import { agentEvents } from '@komova/kmv-agent'
import type { Agent } from '@komova/kmv-agent'
import SystemPrompt from '@komova/kmv-system-prompt'
import ToolRuntime from '@komova/kmv-tools'
import PersistedSessionDataService from '@komova/kmv-session-data-persisted'
import SessionProjectionRegistry from '@komova/kmv-session-projection'
import { createAssistantMessage } from '@komova/kmv-llm'
import * as ToolTodo from '@komova/kmv-tool-todo'
import { createUnpublishedSession, MemorySessionDataService, unsupportedModel, unsupportedInbox, registerTestAgent } from '@komova/kmv-agent-loop-testkit'

/** A fresh Memory-backed provider owned by the calling test. */
async function memoryFixtureContext(): Promise<Context> {
  const fixtureCtx = new Context()
  onTestFinished(() => fixtureCtx.fiber.dispose())
  await fixtureCtx.plugin(MemorySessionDataService)
  return fixtureCtx
}

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

async function agent(ctx: Context): Promise<Agent> {
  const scope = ctx.plugin(() => {})
  const id = brandString<SessionId>('todo-loader-agent')
  const session = await createUnpublishedSession(await memoryFixtureContext(), { id })
  const value: Agent = {
    id, options: {}, session, model: unsupportedModel(),
    inbox: unsupportedInbox(),
    status: 'idle', ctx: scope.ctx,
    followup: () => {}, steer: () => {}, inject: () => {}, wake: () => {}, send: () => {}, cancel() {},
    runMaintenance: task => task(new AbortController().signal),
    whenIdle: () => Promise.resolve(),
  }
  await registerTestAgent(ctx, value)
  return value
}

function resultText(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

/**
 * Boot a cordis.yml carrying the given tool-todo config block.
 * @param configLines - YAML lines nested under the tool's `config:` key.
 * @returns the booted context.
 */
async function boot(configLines: readonly string[]): Promise<Context> {
  root = await mkdtemp(join(tmpdir(), 'kmv-todo-loader-'))
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [
    "- name: '@komova/kmv-agent'",
    "- name: '@komova/kmv-system-prompt'",
    "- name: '@komova/kmv-tools'",
    "- name: '@komova/kmv-tool-registry-native'",
    "- name: '@komova/kmv-session-data-persisted'",
    "- name: '@komova/kmv-session-projection'",
    "- name: '@komova/kmv-tool-todo'",
    ...configLines.length > 0 ? ['  config:', ...configLines] : [],
    '',
  ].join('\n'))

  const ctx = new Context()
  context = ctx
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@komova/kmv-agent', AgentRegistry],
    ['@komova/kmv-system-prompt', SystemPrompt],
    ['@komova/kmv-tools', ToolRuntime],
    ['@komova/kmv-tool-registry-native', NativeToolRegistry],
    ['@komova/kmv-session-data-persisted', PersistedSessionDataService],
    ['@komova/kmv-session-projection', SessionProjectionRegistry],
    ['@komova/kmv-tool-todo', ToolTodo],
  ])
  ctx.loader.internal = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
      return modules.get(specifier)
    },
  } as unknown as NonNullable<typeof ctx.loader.internal>
  await ctx.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(configPath).href } })
  await ctx.loader.await()
  for (const entry of ctx.loader.entries()) await entry.fiber?.await()
  return ctx
}

const PARALLEL_TODOS = [
  { content: 'run subagent a', status: 'in_progress' },
  { content: 'run subagent b', status: 'in_progress' },
]

describe('tool-todo real Loader composition through cordis.yml', () => {
  it('allowParallelInProgress: false narrows the description and rejects a parallel write', async () => {
    const ctx = await boot(['    allowParallelInProgress: false'])
    const description = ctx.tools.getAll().find(s => s.name === 'todo_write')?.description ?? ''
    expect(description).toContain('keep exactly one todo `in_progress`')
    expect(description).not.toContain('several only')

    const owner = await agent(ctx)
    const result = await executeToolFixture(ctx, {
      signal: new AbortController().signal,
      callId: brandString<ToolCallId>('parallel'),
      name: 'todo_write',
      arguments: { todos: PARALLEL_TODOS },
      agent: owner,
    })
    expect(result.isError).toBe(true)
    expect(resultText(result)).toContain('at most one task may be in_progress')
    expect(result.error?.info).toEqual({ name: 'ToolArgsError', code: 'INVALID_ARGS' })
    expect(owner.session.snapshotEvents().some(e => e.type === 'todo/write')).toBe(false)
  }, 30_000)

  it('allowParallelInProgress: true permits a parallel write end to end', async () => {
    const ctx = await boot(['    allowParallelInProgress: true'])
    const description = ctx.tools.getAll().find(s => s.name === 'todo_write')?.description ?? ''
    expect(description).toContain('several only when work runs in parallel')

    const owner = await agent(ctx)
    const result = await executeToolFixture(ctx, {
      signal: new AbortController().signal,
      callId: brandString<ToolCallId>('parallel-enabled'),
      name: 'todo_write',
      arguments: { todos: PARALLEL_TODOS },
      agent: owner,
    })
    expect(result.isError).toBe(false)
    expect(owner.session.snapshotEvents().findLast(e => e.type === 'todo/write')?.data.todos).toEqual(PARALLEL_TODOS)
  }, 30_000)

  it.each([
    { label: 'is omitted', configLines: [], failure: '$.allowParallelInProgress missing required value' },
    { label: 'is not boolean', configLines: ['    allowParallelInProgress: "no"'], failure: '$.allowParallelInProgress expected boolean' },
  ])('fails loading when allowParallelInProgress $label', async ({ configLines, failure }) => {
    // The policy is self-contained, so misconfiguration fails at load: the
    // entry's apply rejects and boot never reaches a running tool.
    await expect(boot(configLines)).rejects.toThrow(failure)
  }, 30_000)

  it('activates stale-list reminders when reminder.enabled is true', async () => {
    const ctx = await boot([
      '    allowParallelInProgress: true',
      '    reminder:',
      '      enabled: true',
      '      intervalSteps: 1',
    ])
    const owner = await agent(ctx)
    owner.session.append('todo/write', { todos: [{ content: 'Follow up', status: 'in_progress' }] })
    owner.session.append('assistant/message', {
      turn: 1,
      step: 1,
      message: createAssistantMessage({
        content: [{ type: 'text', text: 'working' }],
        source: { provider: 'mock', model: 'mock' },
      }),
      stream: [],
    }, { surfaceOp: 'append' })

    const decision = await agentEvents(ctx, owner).waterfall(
      'agent/pre-step',
      {
        modelSelection: { provider: 'mock', model: 'mock' },
        messages: [],
        turn: 1,
        step: 2,
        signal: new AbortController().signal,
      },
      () => Promise.resolve({ kind: 'enter' as const, messages: [] }),
    )
    expect(decision.kind).toBe('enter')
    if (decision.kind !== 'enter') throw new Error('expected an entered step')
    expect(decision.messages).toHaveLength(1)
    expect(decision.messages[0]?.source.kind).toBe('todo-reminder')
  }, 30_000)

  it('rejects a zero reminder interval when loading tool-todo', async () => {
    await expect(boot([
      '    allowParallelInProgress: true',
      '    reminder:',
      '      enabled: true',
      '      intervalSteps: 0',
    ])).rejects.toThrow('$.reminder.intervalSteps')
  }, 30_000)
})
