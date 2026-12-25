import { executeToolFixture } from '@komova/kmv-tool-testkit'
import * as NativeToolRegistry from '@komova/kmv-tool-registry-native'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createDetachedSession, unsupportedModel, provideWorkingDirectoryFixture, unsupportedInbox, registerTestAgent } from '@komova/kmv-agent-loop-testkit'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import Include from '@komova/cordis-plugin-include'
import { brandString } from '@komova/kmv-brand'
import type { ToolCallId } from '@komova/kmv-llm'
import { type SessionId } from '@komova/kmv-session'
import AgentRegistry from '@komova/kmv-agent'
import type { Agent } from '@komova/kmv-agent'
import SystemPrompt from '@komova/kmv-system-prompt'
import ToolRuntime from '@komova/kmv-tools'
import TerminalSessionService from '@komova/kmv-terminal'
import SandboxProvider from '@komova/kmv-sandbox'
import type { ConfinedArgv, SandboxPolicy } from '@komova/kmv-sandbox'
import SandboxPolicyService from '@komova/kmv-sandbox-policy'
import PersistedSessionDataService from '@komova/kmv-session-data-persisted'
import SessionProjectionRegistry from '@komova/kmv-session-projection'
import LocalSubprocessRuntime from '@komova/kmv-subprocess-local'
import * as TerminalLocal from '@komova/kmv-terminal-bash'
import * as ToolPty from '@komova/kmv-tool-terminal'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

class PassthroughSandbox extends SandboxProvider {
  async confine(argv: readonly string[], _policy: SandboxPolicy): Promise<ConfinedArgv> {
    return { argv: [...argv], enforcement: 'full', denialSignatures: [], runnerFailureRules: [] }
  }
}

async function agent(ctx: Context): Promise<Agent> {
  const scope = ctx.plugin(() => {})
  const id = brandString<SessionId>('pty-loader-agent')
  const session = await createDetachedSession(ctx, { id })
  const value: Agent = {
    id, options: {}, session, model: unsupportedModel(),
    inbox: unsupportedInbox(),
    status: 'idle',
    ctx: scope.ctx,
    send: () => {},
    followup: () => {}, steer: () => {}, inject: () => {}, wake: () => {}, cancel() {},
    runMaintenance: job => job(new AbortController().signal),
    whenIdle: () => Promise.resolve(),
  }
  await registerTestAgent(ctx, value)
  return value
}

function resultText(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

const suite = process.platform === 'linux' || process.platform === 'darwin' ? describe : describe.skip

suite('terminal real Loader composition through cordis.yml', () => {
  it('boots cordis.yml and preserves shell state across real tool calls', async () => {
    root = await mkdtemp(join(tmpdir(), 'kmv-pty-loader-'))
    const configPath = join(root, 'cordis.yml')
    await writeFile(configPath, [
      "- name: '@komova/kmv-agent'",
      "- name: '@komova/kmv-system-prompt'",
      "- name: '@komova/kmv-tools'",
      "- name: '@komova/kmv-tool-registry-native'",
      "- name: '@komova/kmv-terminal'",
      "- name: '@komova/kmv-test-sandbox'",
      "- name: '@komova/kmv-session-data-persisted'",
      "- name: '@komova/kmv-session-projection'",
      "- name: '@komova/kmv-sandbox-policy'",
      '  config:',
      '    mode: danger-full-access',
      `    workspaceRoot: ${JSON.stringify(root)}`,
      "- name: '@komova/kmv-subprocess-local'",
      "- name: '@komova/kmv-terminal-bash'",
      '  config:',
      '    pollIntervalMs: 10',
      '    exactProbeAfterMs: 20',
      '    idleSilenceMs: 250',
      '    handoffGraceMs: 250',
      '    timeoutMs: 2000',
      '    disposeGraceMs: 500',
      "- name: '@komova/kmv-tool-terminal'",
      '',
    ].join('\n'))

    context = new Context()

    provideWorkingDirectoryFixture(context)
    context.baseUrl = pathToFileURL(root).href + '/'
    await context.plugin(Loader)
    context.loader.builtins.include = Include
    const modules = new Map<string, unknown>([
      ['@komova/kmv-agent', AgentRegistry],
      ['@komova/kmv-system-prompt', SystemPrompt],
      ['@komova/kmv-tools', ToolRuntime],
      ['@komova/kmv-tool-registry-native', NativeToolRegistry],
      ['@komova/kmv-terminal', TerminalSessionService],
      ['@komova/kmv-test-sandbox', PassthroughSandbox],
      ['@komova/kmv-session-data-persisted', PersistedSessionDataService],
      ['@komova/kmv-session-projection', SessionProjectionRegistry],
      ['@komova/kmv-sandbox-policy', SandboxPolicyService],
      ['@komova/kmv-subprocess-local', LocalSubprocessRuntime],
      ['@komova/kmv-terminal-bash', TerminalLocal],
      ['@komova/kmv-tool-terminal', ToolPty],
    ])
    context.loader.internal = {
      version: 'v2',
      async import(specifier: string) {
        if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
        return modules.get(specifier)
      },
    } as unknown as NonNullable<typeof context.loader.internal>
    await context.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(configPath).href } })
    await context.loader.await()

    const owner = await agent(context)
    const signal = new AbortController().signal
    const spawn = await executeToolFixture(context, {
      signal, callId: brandString<ToolCallId>('spawn'), name: 'terminal_open', arguments: { type: 'shell', name: 'main', cwd: root }, agent: owner,
    })
    expect(resultText(spawn)).toContain('started terminal session pty-1 (main)')

    await executeToolFixture(context, {
      signal, callId: brandString<ToolCallId>('state'), name: 'terminal_send', arguments: { sessionId: 'pty-1', text: 'export KEEP=loader; cd /' }, agent: owner,
    })
    const read = await executeToolFixture(context, {
      signal, callId: brandString<ToolCallId>('read'), name: 'terminal_send', arguments: { sessionId: 'pty-1', text: 'printf "cwd=%s keep=%s\\n" "$PWD" "$KEEP"' }, agent: owner,
    })
    expect(resultText(read)).toContain('cwd=/ keep=loader')
    expect(context.terminals.list(owner)).toHaveLength(1)
  }, 15_000)
})
