import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROTOCOL_VERSION } from '@agentclientprotocol/sdk'
import type { Agent } from '@komova/kmv-agent'
import type { StreamChunk } from '@komova/kmv-llm'
import type { SessionId } from '@komova/kmv-session'
import { makeBridgeKomova, type BridgeKomova } from './komova.ts'
import { brandString } from '@komova/kmv-brand'

describe('ACP connection ownership', () => {
  let komova: BridgeKomova | undefined
  let releaseBlockedDisposal: (() => void) | undefined

  afterEach(async () => {
    const bridge = komova
    komova = undefined
    releaseBlockedDisposal?.()
    releaseBlockedDisposal = undefined
    await bridge?.dispose()
  })

  it('disposal cancels a running prompt and awaits agent teardown', async () => {
    komova = await makeBridgeKomova({ script: ['hang'] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!
    const prompt = komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] })
    await vi.waitFor(() => { expect(agent.status).toBe('running') })

    await komova.acpFiber.dispose()
    await expect(prompt).resolves.toEqual({ stopReason: 'cancelled' })
    expect(agent.status).toBe('idle')
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
  })

  it('disposal drains asynchronous assistant image delivery before releasing sessions', async () => {
    const script: StreamChunk[][] = []
    komova = await makeBridgeKomova({ script })
    const ref = await komova.attachments!.saveImage({ data: Uint8Array.of(4), mediaType: 'image/png' })
    script.push([
      { type: 'block-start', index: 0, blockType: 'image' },
      { type: 'block-end', index: 0, block: { type: 'image', attachment: ref } },
      { type: 'finish', reason: { kind: 'stop' } },
    ])
    const readStarted = Promise.withResolvers<undefined>()
    const releaseRead = Promise.withResolvers<undefined>()
    komova.attachments!.beforeRead = () => {
      readStarted.resolve(undefined)
      return releaseRead.promise
    }
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const prompt = komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'show it' }] })
    await readStarted.promise

    let disposed = false
    const disposal = komova.acpFiber.dispose().finally(() => { disposed = true })
    await Promise.resolve()
    expect(disposed).toBe(false)

    releaseRead.resolve(undefined)
    await disposal
    await expect(prompt).resolves.toEqual({ stopReason: 'cancelled' })
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
  })

  it('drains continuable subagents before disposing its own sessions', async () => {
    komova = await makeBridgeKomova()
    const order: string[] = []
    let drainedParents: readonly Agent[] = []
    // A continuable Activation outlives the turn that started it, so the bridge
    // must release that forest before the agents whose runtime it depends on.
    komova.ctx.provide('subagents', {
      drainDescendants: (parents: readonly Agent[]) => {
        drainedParents = parents
        order.push('drained')
        return Promise.resolve()
      },
    } as never)
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!
    komova.ctx.on('agent/disposed', () => { order.push('agent disposed') })

    await komova.acpFiber.dispose()

    expect(order).toEqual(['drained', 'agent disposed'])
    expect(drainedParents).toEqual([agent])
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
  })

  it('cancels its own prompt before awaiting the descendant drain', async () => {
    komova = await makeBridgeKomova({ script: ['hang'] })
    const order: string[] = []
    const release = Promise.withResolvers<undefined>()
    komova.ctx.provide('subagents', {
      drainDescendants: async () => {
        order.push('drain started')
        await release.promise
        order.push('drain finished')
      },
    } as never)
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!
    void komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] }).catch(() => {})
    await vi.waitFor(() => { expect(agent.status).toBe('running') })
    const cancel = agent.cancel.bind(agent)
    let cancelObserved = false
    vi.spyOn(agent, 'cancel').mockImplementation((...args) => {
      if (!cancelObserved) {
        cancelObserved = true
        order.push('parent cancelled')
      }
      cancel(...args)
    })

    const disposal = komova.acpFiber.dispose()
    // A drain can block on persistence, so the bridge's own turn must already be
    // cancelled rather than running for its whole duration.
    await vi.waitFor(() => { expect(order).toContain('drain started') })
    expect(order).toEqual(['parent cancelled', 'drain started'])
    release.resolve(undefined)
    await disposal
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
  })

  it('reports a failed continuable drain and still disposes its sessions', async () => {
    komova = await makeBridgeKomova()
    const warnings: string[] = []
    komova.ctx.logger.warn = (message: string) => { warnings.push(message) }
    komova.ctx.provide('subagents', {
      drainDescendants: () => Promise.reject(new Error('activation teardown failed')),
    } as never)
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await komova.acpFiber.dispose()

    // A stuck descendant must not strand the bridge's own teardown.
    expect(warnings.some(warning => warning.includes('subagent teardown failed'))).toBe(true)
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
  })

  it('awaits every owned session disposal and reports nested failure reasons', async () => {
    komova = await makeBridgeKomova()
    const create = komova.ctx.agents.create.bind(komova.ctx.agents)
    const releaseSecond = Promise.withResolvers<undefined>()
    const warnings: string[] = []
    let created = 0
    let secondStarted = false
    komova.ctx.logger.warn = (message: string) => { warnings.push(message) }
    const createSpy = vi.spyOn(komova.ctx.agents, 'create').mockImplementation(async (options) => {
      const handle = await create(options)
      const originalDispose = handle.dispose.bind(handle)
      if (created++ === 0) {
        handle.dispose = async () => {
          await originalDispose()
          throw new AggregateError([
            new Error('scope cleanup failed', { cause: new Error('sqlite busy') }),
            new Error('hook cleanup failed'),
          ], 'first session cleanup failed')
        }
      } else {
        handle.dispose = async () => {
          secondStarted = true
          await releaseSecond.promise
          await originalDispose()
        }
      }
      return handle
    })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const first = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const second = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await komova.closeClientTransport()
    await vi.waitFor(() => { expect(secondStarted).toBe(true) })
    expect(warnings.some(warning => warning.includes('connection-close teardown failed'))).toBe(false)

    releaseSecond.resolve(undefined)
    await vi.waitFor(() => {
      expect(warnings.some(warning =>
        warning.includes(
          'ACP agent teardown failed for 1 session(s): '
          + 'first session cleanup failed [scope cleanup failed: sqlite busy; hook cleanup failed]',
        ))).toBe(true)
      expect(komova!.ctx.agents.get(brandString<SessionId>(first.sessionId))).toBeUndefined()
      expect(komova!.ctx.agents.get(brandString<SessionId>(second.sessionId))).toBeUndefined()
    })

    createSpy.mockRestore()
    const disposed = komova
    komova = undefined
    await disposed.dispose().catch(() => undefined)
  })

  it('an ACP-only reload rejects new sessions before creating an orphan', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    await komova.acpFiber.dispose()
    await expect(komova.client.newSession({ cwd: process.cwd(), mcpServers: [] }))
      .rejects.toThrow(/disposed/)
    expect(komova.ctx.agents.list()).toHaveLength(0)
  })

  it.each([
    ['a client disconnect', 'closeClientTransport'],
    ['a failed client transport', 'abortClientTransport'],
  ] as const)('%s disposes its session without plugin disposal', async (_name, disconnect) => {
    komova = await makeBridgeKomova({ script: ['hang'] })
    const bridge = komova
    const create = bridge.ctx.agents.create.bind(bridge.ctx.agents)
    const disposalStarted = Promise.withResolvers<undefined>()
    const releaseDisposal = Promise.withResolvers<undefined>()
    releaseBlockedDisposal = () => { releaseDisposal.resolve(undefined) }
    const disposalCompleted = Promise.withResolvers<undefined>()
    const createSpy = vi.spyOn(bridge.ctx.agents, 'create').mockImplementation(async (options) => {
      const handle = await create(options)
      const dispose = handle.dispose.bind(handle)
      handle.dispose = () => {
        const completion = (async () => {
          disposalStarted.resolve(undefined)
          await releaseDisposal.promise
          await dispose()
          return undefined
        })()
        disposalCompleted.resolve(completion)
        return completion
      }
      return handle
    })
    const running = Promise.withResolvers<undefined>()
    let stopListening: (() => void) | undefined
    try {
      await bridge.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
      const { sessionId } = await bridge.client.newSession({ cwd: process.cwd(), mcpServers: [] })
      const agent = bridge.ctx.agents.get(brandString<SessionId>(sessionId))!
      stopListening = bridge.ctx.on('agent/status', ({ agent: changed, status }) => {
        if (changed === agent && status === 'running') running.resolve(undefined)
      })
      void bridge.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] }).catch(() => {})
      await running.promise

      await bridge[disconnect]()
      await disposalStarted.promise
      expect(bridge.ctx.agents.get(brandString<SessionId>(sessionId))).toBe(agent)
      expect(bridge.ctx.sessions.get(brandString<SessionId>(sessionId))).toBe(agent.session)
      releaseDisposal.resolve(undefined)
      await disposalCompleted.promise
      expect(agent.status).toBe('idle')
      expect(bridge.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
      expect(bridge.ctx.sessions.get(brandString<SessionId>(sessionId))).toBeUndefined()
    } finally {
      releaseDisposal.resolve(undefined)
      stopListening?.()
      createSpy.mockRestore()
    }
  })

  it('disconnect and plugin disposal share one quiescence boundary', async () => {
    komova = await makeBridgeKomova({ script: ['hang'] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!
    void komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] }).catch(() => {})
    await vi.waitFor(() => { expect(agent.status).toBe('running') })

    await Promise.all([komova.closeClientTransport(), komova.acpFiber.dispose()])
    expect(agent.status).toBe('idle')
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))).toBeUndefined()
  })

  it('disposing a session-less bridge is idempotent', async () => {
    komova = await makeBridgeKomova()
    await Promise.all([komova.acpFiber.dispose(), komova.acpFiber.dispose()])
    expect(komova.ctx.agents.list()).toHaveLength(0)
  })
})
