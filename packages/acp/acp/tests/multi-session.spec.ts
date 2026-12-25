import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROTOCOL_VERSION } from '@agentclientprotocol/sdk'
import type { SessionId } from '@komova/kmv-session'
import { makeBridgeKomova, textResponse, type BridgeKomova, type CapturedUpdate } from './komova.ts'
import { brandString } from '@komova/kmv-brand'

function messageTextFor(
  updates: { sessionId: string; update: CapturedUpdate }[],
  sessionId: string,
): string {
  return updates.flatMap(({ sessionId: owner, update }) => (
    owner === sessionId && update.sessionUpdate === 'agent_message_chunk' && update.content.type === 'text'
      ? [update.content.text]
      : []
  )).join('')
}

describe('ACP multi-session isolation', () => {
  let komova: BridgeKomova | undefined

  afterEach(async () => {
    await komova?.dispose()
    komova = undefined
  })

  it('demultiplexes concurrent answers by session id', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('answer-A'), textResponse('answer-B')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const a = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId
    const b = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId

    const [resultA, resultB] = await Promise.all([
      komova.client.prompt({ sessionId: a, prompt: [{ type: 'text', text: 'go A' }] }),
      komova.client.prompt({ sessionId: b, prompt: [{ type: 'text', text: 'go B' }] }),
    ])
    expect(resultA.stopReason).toBe('end_turn')
    expect(resultB.stopReason).toBe('end_turn')
    await vi.waitFor(() => {
      expect(messageTextFor(komova!.sessionUpdates, a)).toBe('answer-A')
      expect(messageTextFor(komova!.sessionUpdates, b)).toBe('answer-B')
    })
  })

  it('cancels one session without affecting another', async () => {
    komova = await makeBridgeKomova({ script: ['hang', textResponse('B done')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const a = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId
    const b = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId

    const pendingA = komova.client.prompt({ sessionId: a, prompt: [{ type: 'text', text: 'hang A' }] })
    await vi.waitFor(() => { expect(komova!.ctx.agents.get(brandString<SessionId>(a))?.status).toBe('running') })
    await komova.client.cancel({ sessionId: a })
    await expect(pendingA).resolves.toEqual({ stopReason: 'cancelled' })
    await expect(komova.client.prompt({ sessionId: b, prompt: [{ type: 'text', text: 'go B' }] }))
      .resolves.toEqual({ stopReason: 'end_turn' })
    await vi.waitFor(() => { expect(messageTextFor(komova!.sessionUpdates, b)).toBe('B done') })
  })

  it('enforces one in-flight prompt independently for each session', async () => {
    komova = await makeBridgeKomova({ script: ['hang', 'hang'] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const a = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId
    const b = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId
    const pendingA = komova.client.prompt({ sessionId: a, prompt: [{ type: 'text', text: 'A' }] })
    const pendingB = komova.client.prompt({ sessionId: b, prompt: [{ type: 'text', text: 'B' }] })
    await vi.waitFor(() => {
      expect(komova!.ctx.agents.get(brandString<SessionId>(a))?.status).toBe('running')
      expect(komova!.ctx.agents.get(brandString<SessionId>(b))?.status).toBe('running')
    })

    await expect(komova.client.prompt({ sessionId: a, prompt: [{ type: 'text', text: 'again' }] }))
      .rejects.toThrow(/already in flight/)
    await Promise.all([komova.client.cancel({ sessionId: a }), komova.client.cancel({ sessionId: b })])
    await expect(pendingA).resolves.toEqual({ stopReason: 'cancelled' })
    await expect(pendingB).resolves.toEqual({ stopReason: 'cancelled' })
  })

  it('drains every live session on bridge disposal', async () => {
    komova = await makeBridgeKomova({ script: ['hang', 'hang'] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const a = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId
    const b = (await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })).sessionId
    const agentA = komova.ctx.agents.get(brandString<SessionId>(a))!
    const agentB = komova.ctx.agents.get(brandString<SessionId>(b))!
    void komova.client.prompt({ sessionId: a, prompt: [{ type: 'text', text: 'A' }] }).catch(() => {})
    void komova.client.prompt({ sessionId: b, prompt: [{ type: 'text', text: 'B' }] }).catch(() => {})
    await vi.waitFor(() => {
      expect(agentA.status).toBe('running')
      expect(agentB.status).toBe('running')
    })

    await komova.acpFiber.dispose()
    expect(komova.ctx.agents.get(brandString<SessionId>(a))).toBeUndefined()
    expect(komova.ctx.agents.get(brandString<SessionId>(b))).toBeUndefined()
  })
})
