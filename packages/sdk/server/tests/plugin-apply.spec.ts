import { MESSAGES_RESPONSE } from './messages-response.ts'
import { FixtureWorkingDirectory, mountWorkingDirectoryFixture } from '../../../subagent/subagent/tests/working-directory-fixture.ts'
import { EventEmitter } from 'node:events'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { PassThrough, Writable } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context, FiberState } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import AgentLoop from '@komova/kmv-agent-loop'
import { mountAgentLoopTestDependencies } from '@komova/kmv-agent-loop-testkit'
import { brandString } from '@komova/kmv-brand'
import { LlmAdapter } from '@komova/kmv-llm'
import type { GenerateOptions, StreamChunk } from '@komova/kmv-llm'
import type { SessionId } from '@komova/kmv-session'
import * as JsonlSessionPersistence from '@komova/kmv-session-persistence-jsonl'
import SubagentRuntime, { NO_START_CAPABILITIES } from '@komova/kmv-subagent'
import * as jsonrpc from '../src/index.ts'

/**
 * Mount the real namespace plugin with in-memory stdio and exit hooks. Covers
 * the full transport/server path, response-before-exit shutdown exactly once,
 * and bare-fiber disposal without process exit.
 */

/** One ordered frame, write completion, or exit observation. */
type WireEvent =
  | { kind: 'frame'; frame: Record<string, unknown> }
  | { kind: 'write-complete'; ids: (string | number)[] }
  | { kind: 'root-disposed' }
  | { kind: 'exit'; code: number }

interface ApplyKomova {
  ctx: Context
  /** The plugin fiber used by the bare-dispose case. */
  fiber: Awaited<ReturnType<Context['plugin']>>
  /** Frames, write completions, and exits in observation order. */
  events: WireEvent[]
  /** Stands in for `process`; SIGTERM has an owner, as under the launcher. */
  processEvents: EventEmitter
  outputErrors: Error[]
  send(frame: Record<string, unknown>): void
  sendRaw(text: string): void
  frames(): Record<string, unknown>[]
  exits(): number[]
  waitForFrame(predicate: (frame: Record<string, unknown>) => boolean, description: string): Promise<Record<string, unknown>>
  dispose(): Promise<void>
}

/** Adapter whose route registration is the delayed Loader entry's readiness fact. */
class DelayedAdapter extends LlmAdapter {
  async * stream(_options: GenerateOptions): AsyncIterable<StreamChunk> {
    throw new Error('not exercised')
  }
}

/** Poll asynchronous output for up to five seconds. */
async function waitFor<T>(get: () => T | undefined, description: string): Promise<T> {
  const deadline = Date.now() + 5000
  for (;;) {
    const value = get()
    if (value !== undefined) return value
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${description}`)
    await new Promise(resolve => setTimeout(resolve, 5))
  }
}

/** Drain asynchronous work before a negative assertion. */
async function settle(): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 25))
}

/** Mount the real plugin on a minimal Komova with in-memory stdio and exit. */
async function mountPlugin(
  storageDir: string,
  options: {
    writeDelayMs?: number
    failFlush?: boolean
    beforeServer?: (ctx: Context) => Promise<void> | void
    startupWaitMs?: number
    /** Mount the directory collaborator before the server; `false` leaves the service absent. */
    workingDirectory?: boolean
  } = {},
): Promise<ApplyKomova> {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx)
  if (options.workingDirectory !== false) await mountWorkingDirectoryFixture(ctx)
  await ctx.plugin(AgentLoop, {})
  await ctx.plugin(JsonlSessionPersistence, { root: storageDir })
  await new Promise(resolve => setTimeout(resolve, 50))
  await options.beforeServer?.(ctx)

  const input = new PassThrough()
  const events: WireEvent[] = []
  const outputErrors: Error[] = []
  let pendingOutput = ''
  // Record frame admission separately from write completion so delayed output
  // tests the flush barrier.
  const output = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      const ids: (string | number)[] = []
      pendingOutput += chunk.toString('utf8')
      for (;;) {
        const newline = pendingOutput.indexOf('\n')
        if (newline < 0) break
        const line = pendingOutput.slice(0, newline).trim()
        pendingOutput = pendingOutput.slice(newline + 1)
        if (line) {
          const frame = JSON.parse(line) as Record<string, unknown>
          events.push({ kind: 'frame', frame })
          if (typeof frame.id === 'string' || typeof frame.id === 'number') ids.push(frame.id)
        }
      }
      const complete = (): void => {
        if (options.failFlush === true && chunk.length === 0) {
          callback(new Error('flush callback failed'))
          return
        }
        events.push({ kind: 'write-complete', ids })
        callback()
      }
      if ((options.writeDelayMs ?? 0) > 0) setTimeout(complete, options.writeDelayMs)
      else complete()
    },
  })
  output.on('error', (error: Error) => { outputErrors.push(error) })
  const exit = (code: number): void => { events.push({ kind: 'exit', code }) }

  ctx.effect(() => () => { events.push({ kind: 'root-disposed' }) }, 'jsonrpc test root-disposal witness')
  const processEvents = new EventEmitter()
  processEvents.on('SIGTERM', () => {})
  const fiber = await ctx.plugin(jsonrpc, {
    input,
    output,
    exit,
    processEvents,
    ...options.startupWaitMs === undefined ? {} : { startupWaitMs: options.startupWaitMs },
  })

  const frames = (): Record<string, unknown>[] =>
    events.flatMap(event => event.kind === 'frame' ? [event.frame] : [])
  return {
    ctx,
    fiber,
    events,
    processEvents,
    outputErrors,
    send: (frame) => { input.write(`${JSON.stringify(frame)}\n`) },
    sendRaw: (text) => { input.write(text) },
    frames,
    exits: () => events.flatMap(event => event.kind === 'exit' ? [event.code] : []),
    waitForFrame: (predicate, description) => waitFor(() => frames().find(predicate), description),
    dispose: async () => { await ctx.fiber.dispose() },
  }
}

const servers: Server[] = []

afterEach(async () => {
  await Promise.all(servers.splice(0).map(server => new Promise(resolve => server.close(resolve))))
  vi.unstubAllEnvs()
})

/** Keyless SSE endpoint for completing a prompt turn. */
async function mockCompletionServer(): Promise<{ url: string; requests: unknown[] }> {
  const requests: unknown[] = []
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    let body = ''
    request.on('data', (chunk: Buffer) => { body += chunk.toString('utf8') })
    request.on('end', () => {
      requests.push(JSON.parse(body))
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(MESSAGES_RESPONSE)
    })
  })
  servers.push(server)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('no port')
  return { url: `http://127.0.0.1:${address.port}`, requests }
}

describe('kmv-sdk-jsonrpc-server plugin apply', () => {
  it('serves initialize over the injected stdio pair', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-init-'))
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    const komova = await mountPlugin(storageDir)
    try {
      komova.send({ jsonrpc: '2.0', id: 'init-1', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'apply-model' } })

      const response = await komova.waitForFrame(frame => frame.id === 'init-1', 'initialize response')
      expect(response).toEqual({
        jsonrpc: '2.0',
        id: 'init-1',
        result: { serverInfo: { name: 'komova-sdk-runtime', version: '0.0.1' } },
      })
      expect(komova.exits()).toEqual([])
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('waits for Loader-owned adapter registration before initialize', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-readiness-'))
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    let markStarted!: () => void
    let release!: () => void
    const started = new Promise<void>((resolve) => { markStarted = resolve })
    const ready = new Promise<void>((resolve) => { release = resolve })
    let delayedEntry: Promise<string> | undefined
    const komova = await mountPlugin(storageDir, {
      beforeServer: async (ctx) => {
        await ctx.plugin(Loader)
        ctx.loader.builtins['delayed-readiness'] = {
          inject: ['llm'],
          async apply(entryCtx: Context) {
            markStarted()
            await ready
            entryCtx.llm.registerAdapter(['delayed-private'], new DelayedAdapter())
          },
        }
        delayedEntry = ctx.loader.create({ name: 'cordis:delayed-readiness' })
        await started
      },
    })
    try {
      const initialize = {
        jsonrpc: '2.0',
        id: 'init-delayed',
        method: 'initialize',
        params: { cwd: storageDir, provider: 'delayed-private', model: 'apply-model' },
      }
      const probe = { jsonrpc: '2.0', id: 'probe-during-delay', method: 'nope/unknown' }
      komova.sendRaw(`${JSON.stringify(initialize)}\n${JSON.stringify(probe)}\n`)

      // The transport processes independent requests concurrently. Receiving
      // this later probe proves the preceding initialize handler has reached
      // its Loader wait, without relying on a scheduler delay.
      await komova.waitForFrame(frame => frame.id === 'probe-during-delay', 'probe while initialize waits')
      expect(komova.frames().some(frame => frame.id === 'init-delayed')).toBe(false)

      release()
      await delayedEntry
      const response = await komova.waitForFrame(frame => frame.id === 'init-delayed', 'initialize response after Loader settlement')
      expect(response).toMatchObject({
        id: 'init-delayed',
        result: { serverInfo: { name: 'komova-sdk-runtime' } },
      })
      expect(komova.ctx.llm.listProviders()).toContainEqual({ id: 'delayed-private', name: 'delayed-private' })
    } finally {
      release()
      await Promise.allSettled(delayedEntry === undefined ? [] : [delayedEntry])
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('holds initialize within startupWaitMs until MCP manager servers leave their first connection attempt', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-mcp-'))
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    const settled = Promise.withResolvers<string[]>()
    const signals: AbortSignal[] = []
    const komova = await mountPlugin(storageDir, {
      startupWaitMs: 5000,
      beforeServer: (ctx) => {
        ctx.provide('mcpManager', { whenSettled: (signal: AbortSignal) => { signals.push(signal); return settled.promise } })
      },
    })
    try {
      const initialize = { jsonrpc: '2.0', id: 'init-mcp', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'apply-model' } }
      const probe = { jsonrpc: '2.0', id: 'probe-during-mcp', method: 'nope/unknown' }
      komova.sendRaw(`${JSON.stringify(initialize)}\n${JSON.stringify(probe)}\n`)
      await komova.waitForFrame(frame => frame.id === 'probe-during-mcp', 'probe while initialize waits for MCP servers')
      expect(komova.frames().some(frame => frame.id === 'init-mcp')).toBe(false)
      expect(signals).toHaveLength(1)
      expect(signals[0]!.aborted).toBe(false)
      settled.resolve([])
      await expect(komova.waitForFrame(frame => frame.id === 'init-mcp', 'initialize response after MCP startup'))
        .resolves.toMatchObject({ result: { serverInfo: { name: 'komova-sdk-runtime' } } })
      expect(komova.ctx.logger.buffer.filter(message => message.type === 'warn')).toEqual([])
    } finally {
      settled.resolve([])
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('answers initialize after startupWaitMs and names the MCP servers still connecting', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-mcp-timeout-'))
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    const komova = await mountPlugin(storageDir, {
      startupWaitMs: 20,
      beforeServer: (ctx) => {
        ctx.provide('mcpManager', {
          whenSettled: (signal: AbortSignal) => new Promise<string[]>((resolve) => {
            signal.addEventListener('abort', () => { resolve(['slow']) }, { once: true })
          }),
        })
      },
    })
    try {
      komova.send({ jsonrpc: '2.0', id: 'init-budget', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'apply-model' } })
      await expect(komova.waitForFrame(frame => frame.id === 'init-budget', 'initialize response after the MCP budget'))
        .resolves.toMatchObject({ result: { serverInfo: { name: 'komova-sdk-runtime' } } })
      expect(komova.ctx.logger.buffer.filter(message => message.type === 'warn').map(message => String(message.args[0])))
        .toEqual(['sdk-jsonrpc-server: initialize continues after 20 ms while MCP servers are still connecting: slow'])
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('skips the startup wait with the default zero startupWaitMs', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-mcp-off-'))
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    const whenSettled = vi.fn((): Promise<string[]> => new Promise(() => {}))
    const komova = await mountPlugin(storageDir, {
      beforeServer: (ctx) => { ctx.provide('mcpManager', { whenSettled }) },
    })
    try {
      komova.send({ jsonrpc: '2.0', id: 'init-default', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'apply-model' } })
      await komova.waitForFrame(frame => frame.id === 'init-default', 'initialize response without the startup wait')
      expect(whenSettled).not.toHaveBeenCalled()
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('drives a session/prompt turn end-to-end and forwards session notifications as output frames', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-prompt-'))
    const llmServer = await mockCompletionServer()
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    vi.stubEnv('DEEPSEEK_BASE_URL', llmServer.url)
    const komova = await mountPlugin(storageDir)
    try {
      komova.send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'dsagent-model' } })
      await komova.waitForFrame(frame => frame.id === 1, 'initialize response')

      komova.send({
        jsonrpc: '2.0',
        id: 2,
        method: 'session/prompt',
        params: { sessionId: 'main', contentBlocks: [{ type: 'text', text: 'fix it' }] },
      })
      const response = await komova.waitForFrame(frame => frame.id === 2, 'prompt response')
      expect((response.result as { messageId?: unknown }).messageId).toBeTypeOf('string')
      await komova.waitForFrame(
        frame => frame.method === 'session.status'
          && (frame.params as { status?: string } | undefined)?.status === 'idle',
        'idle session status',
      )

      expect(llmServer.requests).toHaveLength(1)
      const body = llmServer.requests[0] as { model: string; messages: { role: string }[] }
      expect(body.model).toBe('dsagent-model')
      expect(body.messages.at(-1)?.role).toBe('user')

      // Notifications use the same transport and arrive as id-less frames.
      const notifications = komova.frames().filter(frame => frame.id === undefined)
      expect(notifications.some(frame => frame.method === 'session.event')).toBe(true)
      expect(notifications.findLast(frame => frame.method === 'session.status')).toMatchObject({
        jsonrpc: '2.0',
        params: { sessionId: 'main', status: 'idle' },
      })
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('reports the signal that preceded runtime shutdown to a pending session/wait', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-signal-'))
    const llmServer = await mockCompletionServer()
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    vi.stubEnv('DEEPSEEK_BASE_URL', llmServer.url)
    const komova = await mountPlugin(storageDir, {
      beforeServer: async (ctx) => { await ctx.plugin(SubagentRuntime) },
    })
    const release = Promise.withResolvers<undefined>()
    try {
      const { ctx } = komova
      komova.send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'dsagent-model' } })
      await komova.waitForFrame(frame => frame.id === 1, 'initialize response')
      komova.send({ jsonrpc: '2.0', id: 2, method: 'session/prompt', params: { sessionId: 'main', contentBlocks: [{ type: 'text', text: 'first' }] } })
      await komova.waitForFrame(
        frame => frame.method === 'session.status'
          && (frame.params as { status?: string } | undefined)?.status === 'idle',
        'idle session status',
      )
      const main = ctx.agents.get(brandString<SessionId>('main'))!
      const entered = Promise.withResolvers<undefined>()
      ctx.on('agent/pre-step', async ({ agent }, next) => {
        if (agent.session.header.parentSession !== undefined) {
          entered.resolve(undefined)
          await release.promise
        }
        return next()
      })
      ctx.subagents.registerProvider({
        name: 'local-test', capabilities: NO_START_CAPABILITIES, inheritsParentContext: false,
        continuable: true,
      })
      await ctx.subagents.startActivation({
        provider: 'local-test', label: 'running child', delivery: 'caller', signal: new AbortController().signal,
        parent: main, prompt: [{ type: 'text', text: 'work' }],
      })
      await entered.promise
      komova.send({ jsonrpc: '2.0', id: 3, method: 'session/wait', params: { sessionId: 'main' } })
      // Stream delivery completes before a timer runs, so the wait is joined to the child here.
      await settle()

      komova.processEvents.emit('SIGTERM')
      const agents = ctx.agents
      const disposing = komova.dispose()
      await vi.waitFor(() => { expect(agents.get(main.id)).toBeUndefined() })
      release.resolve(undefined)

      const response = await komova.waitForFrame(frame => frame.id === 3, 'wait response')
      const error = response.error as { code: number; message: string }
      expect(error.code).toBe(-32603)
      expect(error.message).toMatch(new RegExp(
        '^session agent was disposed outside the server: main; the runtime is shutting down; '
        + String.raw`last process event before teardown: SIGTERM at \d{4}-`,
      ))
      await disposing
    } finally {
      release.resolve(undefined)
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('answers shutdown before exiting 0 exactly once, even against a racing second shutdown', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-shutdown-'))
    const komova = await mountPlugin(storageDir, { writeDelayMs: 10 })
    try {
      // One chunk makes the two deferred exit callbacks race.
      const first = { jsonrpc: '2.0', id: 'sd-1', method: 'shutdown' }
      const second = { jsonrpc: '2.0', id: 'sd-2', method: 'shutdown' }
      komova.sendRaw(`${JSON.stringify(first)}\n${JSON.stringify(second)}\n`)

      await waitFor(() => komova.exits().length > 0 ? true : undefined, 'exit recorder call')
      expect(komova.exits()).toEqual([0])

      // Both response writes and the flush barrier complete before exit.
      const exitIndex = komova.events.findIndex(event => event.kind === 'exit')
      const firstResponse = komova.events.findIndex(event => event.kind === 'frame' && event.frame.id === 'sd-1')
      const secondResponse = komova.events.findIndex(event => event.kind === 'frame' && event.frame.id === 'sd-2')
      const firstComplete = komova.events.findIndex(event => event.kind === 'write-complete' && event.ids.includes('sd-1'))
      const secondComplete = komova.events.findIndex(event => event.kind === 'write-complete' && event.ids.includes('sd-2'))
      const flushComplete = komova.events.findIndex(event => event.kind === 'write-complete' && event.ids.length === 0)
      const rootDisposed = komova.events.findIndex(event => event.kind === 'root-disposed')
      expect(firstResponse).toBeGreaterThanOrEqual(0)
      expect(secondResponse).toBeGreaterThanOrEqual(0)
      expect(firstComplete).toBeGreaterThan(firstResponse)
      expect(secondComplete).toBeGreaterThan(secondResponse)
      expect(flushComplete).toBeGreaterThan(firstComplete)
      expect(flushComplete).toBeGreaterThan(secondComplete)
      expect(rootDisposed).toBeGreaterThan(flushComplete)
      expect(exitIndex).toBeGreaterThan(rootDisposed)

      await settle()
      expect(komova.exits()).toEqual([0])
      expect(komova.events.filter(event => event.kind === 'root-disposed')).toHaveLength(1)

      const before = komova.frames().length
      komova.send({ jsonrpc: '2.0', id: 'after-exit', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'x' } })
      await settle()
      expect(komova.frames().length).toBe(before)
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('still disposes and exits once when the flush callback fails', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-flush-failure-'))
    const komova = await mountPlugin(storageDir, { failFlush: true })
    try {
      komova.send({ jsonrpc: '2.0', id: 'sd-fail', method: 'shutdown' })

      await waitFor(() => komova.exits().length > 0 ? true : undefined, 'exit after flush failure')
      await settle()
      expect(komova.exits()).toEqual([0])
      expect(komova.events.filter(event => event.kind === 'root-disposed')).toHaveLength(1)
      expect(komova.outputErrors.map(error => error.message)).toEqual(['flush callback failed'])

      const before = komova.frames().length
      komova.send({ jsonrpc: '2.0', id: 'after-flush-failure', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'x' } })
      await settle()
      expect(komova.frames().length).toBe(before)
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('stops serving on a bare fiber dispose (HMR-style unload) without calling exit', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-dispose-'))
    const komova = await mountPlugin(storageDir)
    try {
      // Prove the handler-rejection path is live before disposal.
      komova.send({ jsonrpc: '2.0', id: 'probe-1', method: 'nope/unknown' })
      const error = await komova.waitForFrame(frame => frame.id === 'probe-1', 'error response for unknown method')
      expect(error.error).toMatchObject({
        code: -32603,
        message: 'unknown Komova SDK runtime method: nope/unknown',
      })

      await komova.fiber.dispose()
      expect(komova.events.some(event => event.kind === 'root-disposed')).toBe(false)

      const before = komova.frames().length
      komova.send({ jsonrpc: '2.0', id: 'probe-2', method: 'initialize', params: { cwd: storageDir, provider: 'deepseek-official', model: 'x' } })
      await settle()
      expect(komova.frames().length).toBe(before)
      expect(komova.exits()).toEqual([])
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })

  it('keeps serving with its handshake while the working-directory service is absent, mounted, and unloaded', async () => {
    const storageDir = await mkdtemp(join(tmpdir(), 'kmv-jsonrpc-apply-directory-'))
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    const komova = await mountPlugin(storageDir, { workingDirectory: false })
    try {
      const request = async (id: string, method: string, params: Record<string, unknown>) => {
        komova.send({ jsonrpc: '2.0', id, method, params })
        return komova.waitForFrame(frame => frame.id === id, `${method} response`)
      }
      const unavailable = {
        code: -32603,
        message: 'working-directory: the service is not mounted; '
          + 'retry after it reloads, or add the working-directory plugin to the profile',
      }
      const initialized = await request('init', 'initialize', { cwd: storageDir, provider: 'deepseek-official', model: 'apply-model' })
      expect(initialized.result).toEqual({ serverInfo: { name: 'komova-sdk-runtime', version: '0.0.1' } })
      expect((await request('absent', 'session/working-directory/get', { sessionId: 'directory' })).error).toEqual(unavailable)

      const provider = await komova.ctx.plugin(FixtureWorkingDirectory)
      const read = await request('mounted', 'session/working-directory/get', { sessionId: 'directory' })
      expect(read.result).toEqual({ cwd: storageDir })

      await provider.dispose()
      const change = await request('unloaded', 'session/working-directory/set', { sessionId: 'directory', path: 'next' })
      expect(change.error).toEqual(unavailable)
      // The same plugin instance answered every request: a restart would have dropped the handshake.
      expect(komova.fiber.state).toBe(FiberState.ACTIVE)
      expect(komova.exits()).toEqual([])
    } finally {
      await komova.dispose()
      await rm(storageDir, { recursive: true, force: true })
    }
  })
})
