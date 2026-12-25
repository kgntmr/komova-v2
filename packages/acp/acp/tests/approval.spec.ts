import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { Context } from '@komova/cordis'
import { PROTOCOL_VERSION } from '@agentclientprotocol/sdk'
import { brandString } from '@komova/kmv-brand'
import type { ToolCallId } from '@komova/kmv-llm'
import type { Agent } from '@komova/kmv-agent'
import { SessionSeq, type Session as SessionInterface, type SessionEvent, type SessionId } from '@komova/kmv-session'
import { createUnpublishedSession, MemorySessionDataService } from '@komova/kmv-agent-loop-testkit'
import ApprovalService, { type ApprovalRequest } from '@komova/kmv-user-approval'
import { makeBridgeKomova, type BridgeKomova } from './komova.ts'

/** A fresh Memory-backed provider owned by the calling test. */
async function memoryFixtureContext(): Promise<Context> {
  const fixtureCtx = new Context()
  onTestFinished(() => fixtureCtx.fiber.dispose())
  await fixtureCtx.plugin(MemorySessionDataService)
  return fixtureCtx
}

describe('ACP machine permission policy', () => {
  let komova: BridgeKomova | undefined

  afterEach(async () => {
    await komova?.dispose()
    komova = undefined
  })

  async function ownedRequest(overrides: Partial<ApprovalRequest> = {}): Promise<ApprovalRequest> {
    if (komova === undefined) throw new Error('missing komova')
    await komova.ctx.plugin(ApprovalService)
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!
    agent.session.append('turn/start', { turn: 1 })
    agent.session.append('step/start', { turn: 1, step: 1 })
    agent.session.append('tool/call', { turn: 1, step: 1, callId: brandString<ToolCallId>('call-9'), name: 'bash', arguments: '{}' })
    return { agent, toolName: 'bash', callId: brandString<ToolCallId>('call-9'), ...overrides }
  }

  it('maps the two advertised one-shot choices', async () => {
    komova = await makeBridgeKomova()
    komova.onPermission = () => {
      expect(komova?.sessionUpdates.at(-1)?.update).toMatchObject({
        sessionUpdate: 'tool_call',
        toolCallId: 'call-9',
      })
      return { outcome: { outcome: 'selected', optionId: 'allow-once' } }
    }
    const request = await ownedRequest()
    await expect(komova.ctx.approval.request(request)).resolves.toBe('allowed-once')
    expect(komova.permissionRequests[0]).toMatchObject({
      sessionId: request.agent.session.id,
      toolCall: { toolCallId: 'call-9' },
      options: [
        { optionId: 'allow-once', kind: 'allow_once' },
        { optionId: 'reject-once', kind: 'reject_once' },
      ],
    })

    komova.onPermission = () => ({ outcome: { outcome: 'selected', optionId: 'reject-once' } })
    await expect(komova.ctx.approval.request(request)).resolves.toBe('rejected')
  })

  it('maps cancellation and unknown choices without granting access', async () => {
    komova = await makeBridgeKomova()
    const request = await ownedRequest()
    await expect(komova.ctx.approval.request(request)).resolves.toBe('cancelled')
    komova.onPermission = () => ({ outcome: { outcome: 'selected', optionId: 'unknown-grant' } })
    await expect(komova.ctx.approval.request(request)).resolves.toBe('rejected')
  })

  it('fails closed when the client errors the permission request', async () => {
    komova = await makeBridgeKomova()
    const request = await ownedRequest()
    komova.onPermission = () => { throw new Error('client gone') }
    await expect(komova.ctx.approval.request(request)).resolves.toBe('unavailable')
  })

  it('delegates a same-id foreign agent', async () => {
    komova = await makeBridgeKomova()
    const request = await ownedRequest()
    const events: SessionEvent[] = [{ type: 'turn/start', seq: SessionSeq(0), time: 0, data: { turn: 1 } }]
    const session: SessionInterface = await createUnpublishedSession(
      await memoryFixtureContext(),
      { id: request.agent.session.id, seed: events },
    )
    const foreign = { session } as Agent
    await expect(komova.ctx.approval.request({ agent: foreign, toolName: 'bash', callId: brandString<ToolCallId>('call') }))
      .resolves.toBe('unavailable')
    expect(komova.permissionRequests).toHaveLength(0)
  })

  it('delegates requests that have no protocol tool-call identity', async () => {
    komova = await makeBridgeKomova()
    const request = await ownedRequest()
    await expect(komova.ctx.approval.request({ agent: request.agent, toolName: request.toolName }))
      .resolves.toBe('unavailable')
    expect(komova.permissionRequests).toHaveLength(0)
  })
})
