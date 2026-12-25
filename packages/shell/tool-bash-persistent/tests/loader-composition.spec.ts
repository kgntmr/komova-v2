import { executeToolFixture } from '@komova/kmv-tool-testkit'
import * as NativeToolRegistry from '@komova/kmv-tool-registry-native'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createUnpublishedSession, MemorySessionDataService, unsupportedModel, provideWorkingDirectoryFixture, unsupportedInbox, registerTestAgent } from '@komova/kmv-agent-loop-testkit'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { Context } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import Include from '@komova/cordis-plugin-include'
import type { ToolCallId } from '@komova/kmv-llm'
import { brandString } from '@komova/kmv-brand'
import { SESSION_FORMAT_VERSION, type SessionId } from '@komova/kmv-session'
import AgentRegistry from '@komova/kmv-agent'
import type { Agent } from '@komova/kmv-agent'
import TerminalSessionService from '@komova/kmv-terminal'
import * as TerminalLocal from '@komova/kmv-terminal-bash'
import SandboxProvider from '@komova/kmv-sandbox'
import type { ConfinedArgv, SandboxPolicy } from '@komova/kmv-sandbox'
import SandboxPolicyService from '@komova/kmv-sandbox-policy'
import PersistedSessionDataService from '@komova/kmv-session-data-persisted'
import SessionProjectionRegistry from '@komova/kmv-session-projection'
import LocalSubprocessRuntime from '@komova/kmv-subprocess-local'
import SystemPrompt from '@komova/kmv-system-prompt'
import ToolRuntime from '@komova/kmv-tools'
import * as ToolBashPersistent from '@komova/kmv-tool-bash-persistent'

let root: string | undefined
let context: Context | undefined

/** A fresh Memory-backed provider owned by the calling test. */
async function memoryFixtureContext(): Promise<Context> {
  const fixtureCtx = new Context()
  onTestFinished(() => fixtureCtx.fiber.dispose())
  await fixtureCtx.plugin(MemorySessionDataService)
  return fixtureCtx
}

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

async function agent(ctx: Context, cwd: string): Promise<Agent> {
  const id = brandString<SessionId>('persistent-bash-loader-agent')
  const scope = ctx.plugin(() => {})
  const session = await createUnpublishedSession(await memoryFixtureContext(), {
    id, seed: [], header: { version: SESSION_FORMAT_VERSION, id, createdAt: 0, cwd, isSeeded: false },
  })
  const value: Agent = {
    id,
    options: {},
    session,
    model: unsupportedModel(),
    inbox: unsupportedInbox(),
    status: 'idle',
    ctx: scope.ctx,
    send: () => {},
    followup: () => {},
    wake: () => {},
    steer: () => ({ outcome: Promise.resolve({ status: 'rejected' as const }) }),
    inject: () => {},
    cancel() {},
    runMaintenance: task => task(new AbortController().signal),
    whenIdle: () => Promise.resolve(),
  }
  await registerTestAgent(ctx, value)
  return value
}

function text(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

const suite = process.platform === 'linux' || process.platform === 'darwin' ? describe : describe.skip

suite('persistent Bash through a real cordis.yml Loader composition', () => {
  it('preserves cwd and environment across calls', async () => {
    root = await mkdtemp(join(tmpdir(), 'kmv-persistent-bash-loader-'))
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
      // The silence tier is pushed beyond the send bound, so no send below can
      // settle as inferred_idle: every case proves the controlled-prompt fast
      // path that the production defaults (3.5s silence) would otherwise mask.
      '    idleSilenceMs: 30000',
      '    handoffGraceMs: 100',
      '    scrollbackLines: 20000',
      '    timeoutMs: 2000',
      '    disposeGraceMs: 500',
      "- name: '@komova/kmv-tool-bash-persistent'",
      '  config:',
      '    timeoutMs: 5000',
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
      ['@komova/kmv-tool-bash-persistent', ToolBashPersistent],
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

    const owner = await agent(context, root)
    const signal = new AbortController().signal
    const execute = (id: string, command: string) => executeToolFixture(context!, {
      signal,
      callId: brandString<ToolCallId>(id),
      name: 'bash',
      arguments: { command },
      agent: owner,
    })

    expect(context.tools.getAll().map(schema => schema.name)).toEqual(['bash'])
    await execute('state', 'export KEEP=loader; mkdir -p nested; cd nested')
    const observed = text(await execute('observe', 'printf "cwd=%s keep=%s\\n" "$PWD" "$KEEP"'))
    expect(observed).toContain(`cwd=${join(root, 'nested')} keep=loader`)
    expect(observed).not.toContain('KMV_PERSISTENT_BASH')

    const multiline = text(await execute(
      'multiline',
      'value="line one"\nprintf "%s:%s\\n" "$value" "it\'s fine"',
    ))
    expect(multiline).toBe("line one:it's fine\n[Command finished with exit code 0]")
    expect(multiline).not.toContain('KMV_PERSISTENT_BASH')

    const heredoc = text(await execute(
      'heredoc',
      "cat <<'EOF'\nalpha\nbeta\nEOF",
    ))
    expect(heredoc).toBe('alpha\nbeta\n[Command finished with exit code 0]')

    // Interactive bash applies history expansion to typed input before parsing;
    // it must neither rewrite `!` sequences nor drop the whole wrapper line.
    const history = text(await execute(
      'history-expansion',
      "echo '<!doctype html>' > page.html; cat page.html; echo 'it'; echo hi!!",
    ))
    expect(history).toBe('<!doctype html>\nit\nhi!!\n[Command finished with exit code 0]')

    const pipeline = text(await execute(
      'pipeline',
      '{ sleep 0.1; printf "delayed\\n"; } | cat',
    ))
    expect(pipeline).toBe('delayed\n[Command finished with exit code 0]')

    // Every trailing newline is dropped before the status trailer.
    const trailing = text(await execute('trailing-newlines', 'printf "tail\\n\\n\\n"'))
    expect(trailing).toBe('tail\n[Command finished with exit code 0]')
    expect(text(await execute('nonzero', 'exit_code() { return 3; }; exit_code')))
      .toBe('[Command finished with exit code 3]')

    const large = text(await execute('large-output', 'seq 1 12050'))
    expect(large.startsWith('1\n2\n3\n')).toBe(true)
    expect(large).toContain('<response clipped>')
    expect(large).not.toContain('beginning of this command output was dropped')

    // `exec` replaces the wrapper before its end marker prints; the seam's
    // stdin_read readiness is what returns the replacement shell's prompt
    // instead of spinning until the tool deadline.
    const execed = text(await execute('exec-replacement', 'exec bash --noprofile --norc -i'))
    expect(execed).toBe('kmv> ')

    const exited = text(await execute('exit', 'exit'))
    expect(exited).toContain('next bash call starts from the workspace')
    expect(text(await execute('after-exit', 'printf "%s\\n" "$PWD"'))).toBe(`${root}\n[Command finished with exit code 0]`)
  }, 20_000)
})
