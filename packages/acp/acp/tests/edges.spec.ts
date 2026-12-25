import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROTOCOL_VERSION } from '@agentclientprotocol/sdk'
import { brandString } from '@komova/kmv-brand'
import { createUserMessage, type ToolCallId, type StreamChunk  } from '@komova/kmv-llm'
import type { ContextFormed } from '@komova/kmv-llm'
import type { SessionId } from '@komova/kmv-session'
import { defineContentToolFixture } from '@komova/kmv-tool-testkit'
import { makeBridgeKomova, textResponse, type BridgeKomova } from './komova.ts'

declare module '@komova/kmv-llm' {
  interface MessageSourceMap {
    'test': { kind: 'test' } & ContextFormed
  }
}

function toolCallResponse(): StreamChunk[] {
  return [
    { type: 'block-start', index: 0, blockType: 'reasoning' },
    { type: 'reasoning-delta', index: 0, text: 'inspect first' },
    { type: 'block-end', index: 0, block: { type: 'reasoning', text: 'inspect first' } },
    { type: 'block-start', index: 1, blockType: 'tool-call' },
    { type: 'tool-call-delta', index: 1, id: brandString<ToolCallId>('call-1'), name: 'echo', argumentsDelta: '{}' },
    { type: 'block-end', index: 1, block: { type: 'tool-call', id: brandString<ToolCallId>('call-1'), name: 'echo', arguments: '{}' } },
    { type: 'usage', usage: { inputTokens: 8, outputTokens: 2, reasoningTokens: 1 } },
    { type: 'finish', reason: { kind: 'tool-calls' } },
  ]
}

describe('ACP automation output boundary', () => {
  let komova: BridgeKomova | undefined

  afterEach(async () => {
    await komova?.dispose()
    komova = undefined
  })

  it('emits committed reasoning, generic tool lifecycle, usage, and final text in order', async () => {
    komova = await makeBridgeKomova({ script: [toolCallResponse(), textResponse('done')] })
    komova.ctx.tools.register(defineContentToolFixture({
      name: 'echo',
      description: 'Return a deterministic result.',
      parameters: {},
      execute: () => Promise.resolve([{ type: 'text', text: 'tool result' }]),
    }))
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] })

    await vi.waitFor(() => { expect(komova!.updates.at(-1)?.sessionUpdate).toBe('usage_update') })
    expect(komova.updates.map(update => update.sessionUpdate)).toEqual([
      'agent_thought_chunk',
      'usage_update',
      'tool_call',
      'tool_call_update',
      'agent_message_chunk',
      'usage_update',
    ])
    expect(komova.updates[0]).toMatchObject({
      sessionUpdate: 'agent_thought_chunk',
      content: { type: 'text', text: 'inspect first' },
    })
    expect('messageId' in komova.updates[0]!).toBe(true)
    expect(komova.updates[2]).toMatchObject({
      sessionUpdate: 'tool_call',
      toolCallId: 'call-1',
      title: 'echo',
      kind: 'other',
      status: 'in_progress',
      rawInput: {},
    })
    expect(komova.updates[3]).toMatchObject({
      sessionUpdate: 'tool_call_update',
      toolCallId: 'call-1',
      status: 'completed',
      content: [{ type: 'content', content: { type: 'text', text: 'tool result' } }],
    })
    expect(komova.updates[4]).toMatchObject({
      sessionUpdate: 'agent_message_chunk',
      content: { type: 'text', text: 'done' },
    })
    expect('messageId' in komova.updates[4]!).toBe(true)
    expect(komova.updates[5]).toMatchObject({
      sessionUpdate: 'usage_update',
      size: 1_024,
    })
    if (komova.updates[5]?.sessionUpdate !== 'usage_update') throw new Error('expected usage update')
    expect(typeof komova.updates[5].used).toBe('number')
  })

  it('ignores events from agents the bridge does not own', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('foreign')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const { agent } = await komova.ctx.agents.create({
      sessionId: brandString<SessionId>('foreign'),
      agentOptions: { provider: 'mock', model: 'mock' },
    })
    agent.followup(createUserMessage({ content: [{ type: 'text', text: 'go' }], source: { kind: 'user' } }))
    await agent.whenIdle()
    expect(komova.updates).toHaveLength(0)
  })

  it('delivers output from a bridge-owned session driven by another in-process producer', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('external')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!

    agent.followup(createUserMessage({ content: [{ type: 'text', text: 'go' }], source: { kind: 'test' } }))
    await agent.whenIdle()
    await vi.waitFor(() => { expect(komova!.updates.at(-1)?.sessionUpdate).toBe('usage_update') })

    expect(komova.updates[0]).toMatchObject({
      sessionUpdate: 'agent_message_chunk',
      content: { type: 'text', text: 'external' },
    })
    expect('messageId' in komova.updates[0]!).toBe(true)
  })

  it('contains output conversion failure outside an ACP prompt', async () => {
    komova = await makeBridgeKomova({ script: [[
      { type: 'block-start', index: 0, blockType: 'image' },
      {
        type: 'block-end',
        index: 0,
        block: {
          type: 'image',
          attachment: {
            attachmentId: `sha256:${'a'.repeat(64)}` as never,
            mediaType: 'image/png',
            bytes: 1,
            width: 1,
            height: 1,
          },
        },
      },
      { type: 'finish', reason: { kind: 'stop' } },
    ]] })
    const warn = vi.spyOn(komova.ctx.logger, 'warn')
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))!

    agent.followup(createUserMessage({ content: [{ type: 'text', text: 'go' }], source: { kind: 'test' } }))
    await agent.whenIdle()
    await vi.waitFor(() => { expect(warn).toHaveBeenCalledWith(expect.stringContaining('output conversion failed')) })
    expect(komova.updates).toEqual([])
  })

  // `session/update` is a JSON-RPC notification, so a client-side handler
  // failure never reaches the bridge; this pins that the prompt still settles
  // normally with such a client. The bridge's own write-failure guard is
  // transport-level and documented untestable at `notify`.
  it('settles the prompt normally when the client rejects update notifications', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('answer')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    komova.onSessionUpdateError = () => {}
    await expect(komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] }))
      .resolves.toEqual({ stopReason: 'end_turn' })
  })
})
