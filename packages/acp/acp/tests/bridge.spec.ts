import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROTOCOL_VERSION } from '@agentclientprotocol/sdk'
import { mkdir, mkdtemp, realpath, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AttachmentError } from '@komova/kmv-attachment'
import LocalFileSystem from '@komova/kmv-fs-local'
import type { ToolCallId, StreamChunk } from '@komova/kmv-llm'
import { SESSION_FORMAT_VERSION, type SessionId, SessionLogOffset, SessionSeq } from '@komova/kmv-session'
import type { SessionHeader } from '@komova/kmv-session'
import { brandString } from '@komova/kmv-brand'
import type { SessionPersistenceRevision, SessionPersistenceSnapshot } from '@komova/kmv-session-persistence'
import { defineContentToolFixture } from '@komova/kmv-tool-testkit'
import { createLiveSession } from '@komova/kmv-agent-loop-testkit'
import { makeBridgeKomova, textResponse, type BridgeKomova } from './komova.ts'
import { startHttpMcpFixture } from '../../../mcp/mcp-client/tests/http-fixture.ts'

/** Wrap a bare header as the snapshot shape `SessionPersistence.list` now returns. */
function snapshotOf(header: SessionHeader): SessionPersistenceSnapshot {
  return { header, revision: brandString<SessionPersistenceRevision>(`test-${header.id}`) }
}

function oneToolCall(): StreamChunk[] {
  return [
    { type: 'block-start', index: 0, blockType: 'tool-call' },
    { type: 'tool-call-delta', index: 0, id: brandString<ToolCallId>('call-switch'), name: 'switch_model', argumentsDelta: '{}' },
    {
      type: 'block-end',
      index: 0,
      block: { type: 'tool-call', id: brandString<ToolCallId>('call-switch'), name: 'switch_model', arguments: '{}' },
    },
    { type: 'finish', reason: { kind: 'tool-calls' } },
  ]
}

describe('automation-only ACP bridge', () => {
  let komova: BridgeKomova | undefined

  afterEach(async () => {
    await komova?.dispose()
    komova = undefined
  })

  it('advertises the standard automation controls without private metadata', async () => {
    komova = await makeBridgeKomova()
    const response = await komova.client.initialize({
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: { _meta: { terminal_output: true } },
    })

    expect(response).toEqual({
      protocolVersion: PROTOCOL_VERSION,
      agentInfo: { name: 'komova-acp', version: '0.0.1' },
      agentCapabilities: {
        mcpCapabilities: { http: true },
        promptCapabilities: { image: false, audio: false, embeddedContext: false },
        sessionCapabilities: { close: {}, list: {}, resume: {} },
      },
      authMethods: [],
    })
  })

  it('advertises image prompts only with an exact capable route and attachment store', async () => {
    komova = await makeBridgeKomova({ imageCapable: true })
    const capable = await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    expect(capable.agentCapabilities?.promptCapabilities?.image).toBe(true)
    await komova.dispose()

    komova = await makeBridgeKomova({ imageCapable: true, attachments: false })
    const noStore = await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    expect(noStore.agentCapabilities?.promptCapabilities?.image).toBe(false)
  })

  it('negotiates an unsupported version and accepts the required no-op authentication call', async () => {
    komova = await makeBridgeKomova()
    const response = await komova.client.initialize({ protocolVersion: 0, clientCapabilities: {} })
    expect(response.protocolVersion).toBe(PROTOCOL_VERSION)
    await expect(komova.client.authenticate({ methodId: 'unused' })).resolves.toEqual({})
  })

  it('creates a session, emits one committed answer, and settles the prompt', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('hello there')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const result = await komova.client.prompt({
      sessionId,
      prompt: [{ type: 'text', text: 'say hello' }],
    })

    expect(result.stopReason).toBe('end_turn')
    await vi.waitFor(() => { expect(komova!.updates.at(-1)?.sessionUpdate).toBe('usage_update') })
    expect(komova.updates[0]).toMatchObject({
      sessionUpdate: 'agent_message_chunk',
      content: { type: 'text', text: 'hello there' },
    })
    expect('messageId' in komova.updates[0]!).toBe(true)
    if ('messageId' in komova.updates[0]!) expect(typeof komova.updates[0].messageId).toBe('string')
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))?.session.header.cwd).toBe(process.cwd())
    expect(komova.adapter.requests[0]?.messages.at(-1)?.content).toEqual([{ type: 'text', text: 'say hello' }])
  })

  it('records the canonical workspace directory in the Session header', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('ok')] })
    const scratch = await realpath(await mkdtemp(join(tmpdir(), 'kmv-acp-canonical-')))
    try {
      const real = join(scratch, 'real')
      const link = join(scratch, 'link')
      await mkdir(real)
      await symlink(real, link)
      await komova.ctx.plugin(LocalFileSystem, { cwd: real })
      await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
      const { sessionId } = await komova.client.newSession({ cwd: link, mcpServers: [] })
      expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))?.session.header.cwd).toBe(real)
    } finally {
      await rm(scratch, { recursive: true, force: true })
    }
  })

  it('closes one active session without affecting its neighbor', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const first = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const second = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await komova.client.closeSession({ sessionId: first.sessionId })

    expect(komova.ctx.agents.get(brandString<SessionId>(first.sessionId))).toBeUndefined()
    expect(komova.ctx.agents.get(brandString<SessionId>(second.sessionId))).toBeDefined()
    await expect(komova.client.prompt({
      sessionId: first.sessionId,
      prompt: [{ type: 'text', text: 'closed' }],
    })).rejects.toThrow(/unknown session/)
  })

  it('cancels a running prompt and makes its session resumable before close returns', async () => {
    komova = await makeBridgeKomova({ script: ['hang', textResponse('resumed')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const prompt = komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'hang' }] })
    await vi.waitFor(() => {
      expect(komova!.ctx.agents.get(brandString<SessionId>(created.sessionId))?.status).toBe('running')
    })

    await komova.client.closeSession({ sessionId: created.sessionId })

    await expect(prompt).resolves.toEqual({ stopReason: 'cancelled' })
    await expect(komova.client.listSessions({})).resolves.toMatchObject({
      sessions: [{ sessionId: created.sessionId, cwd: process.cwd() }],
    })
    await komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd(), mcpServers: [] })
  })

  it('shares one close operation and rejects new work while close is draining', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const flushing: PromiseWithResolvers<void> = Promise.withResolvers()
    const flush = vi.spyOn(komova.ctx.sessions, 'flush').mockImplementationOnce(() => flushing.promise.then(() => true))

    const first = komova.client.closeSession({ sessionId: created.sessionId })
    await vi.waitFor(() => { expect(flush).toHaveBeenCalled() })
    const second = komova.client.closeSession({ sessionId: created.sessionId })
    komova.registerCatalogProvider('closing-topology')
    await expect(komova.client.prompt({
      sessionId: created.sessionId,
      prompt: [{ type: 'text', text: 'too late' }],
    })).rejects.toThrow(/session is closing/)
    flushing.resolve()

    await expect(Promise.all([first, second])).resolves.toEqual([{}, {}])
  })

  it('disposes the Agent and reports an explicit close drain failure', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(created.sessionId))!
    vi.spyOn(agent, 'whenIdle').mockRejectedValueOnce(new Error('idle probe failed'))

    await expect(komova.client.closeSession({ sessionId: created.sessionId })).rejects.toThrow(/session close failed/)

    expect(komova.ctx.agents.get(brandString<SessionId>(created.sessionId))).toBeUndefined()
  })

  it('resumes a closed persisted session without replaying its history', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('first answer'), textResponse('second answer')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'first prompt' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })
    const updatesBeforeResume = komova.updates.length

    const statSpy = vi.spyOn(komova.ctx.sessionPersistence, 'stat')
    const listSpy = vi.spyOn(komova.ctx.sessionPersistence, 'list')
    const resumed = await komova.client.resumeSession({
      sessionId: created.sessionId,
      cwd: process.cwd(),
      mcpServers: [],
    })
    // Resume authorizes one known id through a point stat, never a corpus scan.
    expect(statSpy).toHaveBeenCalledWith(brandString<SessionId>(created.sessionId), expect.anything())
    expect(listSpy).not.toHaveBeenCalled()
    expect(Array.isArray(resumed.configOptions)).toBe(true)
    expect(komova.updates).toHaveLength(updatesBeforeResume)
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'second prompt' }] })

    expect(komova.adapter.requests[1]?.messages.map(message => message.content)).toContainEqual([
      { type: 'text', text: 'first prompt' },
    ])
  })

  it('materializes an empty closed session for list and resume', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await komova.client.closeSession({ sessionId: created.sessionId })

    await expect(komova.client.listSessions({})).resolves.toEqual({
      sessions: [{ sessionId: created.sessionId, cwd: process.cwd() }],
    })
    await expect(komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() }))
      .resolves.toHaveProperty('configOptions')
  })

  it('rejects active or wrong-workspace resume before composing another Agent', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('persisted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await expect(komova.client.resumeSession({
      sessionId: created.sessionId,
      cwd: process.cwd(),
      mcpServers: [],
    })).rejects.toThrow(/already active/)
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })
    const resume = vi.spyOn(komova.ctx.agents, 'resume')

    await expect(komova.client.resumeSession({
      sessionId: created.sessionId,
      cwd: tmpdir(),
      mcpServers: [],
    })).rejects.toThrow(/cwd does not match/)
    expect(resume).not.toHaveBeenCalled()

    await expect(komova.client.resumeSession({
      sessionId: created.sessionId,
      cwd: `${process.cwd()}/packages/..`,
      mcpServers: [],
    })).resolves.toHaveProperty('configOptions')
  })

  it('reserves a persisted id across concurrent resume admission', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('persisted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })
    const resume = komova.ctx.agents.resume.bind(komova.ctx.agents)
    const entered: PromiseWithResolvers<void> = Promise.withResolvers()
    const release: PromiseWithResolvers<void> = Promise.withResolvers()
    vi.spyOn(komova.ctx.agents, 'resume').mockImplementationOnce(async (options) => {
      entered.resolve()
      await release.promise
      return resume(options)
    })

    const first = komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() })
    await entered.promise
    await expect(komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() }))
      .rejects.toThrow(/already active/)
    await expect(komova.client.listSessions({})).resolves.toEqual({ sessions: [] })
    release.resolve()

    await expect(first).resolves.toHaveProperty('configOptions')
  })

  it('excludes a globally live session owned outside this ACP bridge', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const sessionId = brandString<SessionId>('other-frontend-live')
    await createLiveSession(komova.ctx, { id: sessionId, meta: { cwd: process.cwd() } })
    vi.spyOn(komova.ctx.sessionPersistence, 'list').mockResolvedValue([snapshotOf({
      version: SESSION_FORMAT_VERSION,
      id: sessionId,
      createdAt: 1,
      isSeeded: false,
      cwd: process.cwd(),
    })])
    const resume = vi.spyOn(komova.ctx.agents, 'resume')

    await expect(komova.client.listSessions({})).resolves.toEqual({ sessions: [] })
    await expect(komova.client.resumeSession({
      sessionId,
      cwd: process.cwd(),
      mcpServers: [],
    })).rejects.toThrow(/already active/)
    expect(resume).not.toHaveBeenCalled()
  })

  it('rejects unknown resume ids and rolls back invalid resume MCP', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('persisted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    await expect(komova.client.resumeSession({
      sessionId: 'missing',
      cwd: process.cwd(),
    })).rejects.toThrow(/not resumable/)
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })
    const duplicate = { name: 'same', command: process.execPath, args: [], env: [] }

    await expect(komova.client.resumeSession({
      sessionId: created.sessionId,
      cwd: process.cwd(),
      mcpServers: [duplicate, duplicate],
    })).rejects.toThrow(/duplicate normalized name/)
    expect(komova.ctx.agents.list()).toHaveLength(0)
  })

  it('restores the deployment selection when persisted events have no request header', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const agent = komova.ctx.agents.get(brandString<SessionId>(created.sessionId))!
    agent.session.append('session/title', { title: 'materialized', messageSeqs: [], source: { kind: 'user' } })
    await komova.client.closeSession({ sessionId: created.sessionId })

    const resumed = await komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() })

    expect(resumed.configOptions?.find(option => option.id === 'model')).toMatchObject({
      currentValue: '["mock","mock"]',
    })
  })

  it('restores a pending model selection without any request header', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.setSessionConfigOption({
      sessionId: created.sessionId, configId: 'model', value: '["mock","plain"]',
    })
    const agent = komova.ctx.agents.get(brandString<SessionId>(created.sessionId))!
    expect(agent.session.requestHeader()).toBeUndefined()
    expect(agent.session.snapshotEvents().some(event => event.type === 'model/selection')).toBe(true)
    await komova.client.closeSession({ sessionId: created.sessionId })

    const resumed = await komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() })
    expect(resumed.configOptions?.find(option => option.id === 'model')).toMatchObject({
      currentValue: '["mock","plain"]',
    })
  })

  it('restores an explicitly selected reasoning effort', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('persisted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'reasoning_effort',
      value: 'low',
    })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })

    const resumed = await komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() })

    expect(resumed.configOptions?.find(option => option.id === 'reasoning_effort')).toMatchObject({
      currentValue: 'low',
    })
  })

  it('lists closed persisted sessions without presentation metadata', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('answer')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist me' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })

    await expect(komova.client.listSessions({})).resolves.toEqual({
      sessions: [{ sessionId: created.sessionId, cwd: process.cwd() }],
    })
  })

  it('paginates resumable sessions with an opaque deterministic cursor', async () => {
    komova = await makeBridgeKomova({
      config: { sessionListPageSize: 1 },
      script: [textResponse('first'), textResponse('second')],
    })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const first = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: first.sessionId, prompt: [{ type: 'text', text: 'first' }] })
    await komova.client.closeSession({ sessionId: first.sessionId })
    const second = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: second.sessionId, prompt: [{ type: 'text', text: 'second' }] })
    await komova.client.closeSession({ sessionId: second.sessionId })

    const firstPage = await komova.client.listSessions({})
    expect(firstPage.sessions).toHaveLength(1)
    expect(firstPage.nextCursor).toEqual(expect.any(String))
    if (typeof firstPage.nextCursor !== 'string') throw new Error('expected a pagination cursor')
    const secondPage = await komova.client.listSessions({ cursor: firstPage.nextCursor })
    expect(secondPage.sessions).toHaveLength(1)
    expect(secondPage.nextCursor).toBeUndefined()
    expect(new Set([...firstPage.sessions, ...secondPage.sessions].map(item => item.sessionId)))
      .toEqual(new Set([first.sessionId, second.sessionId]))
    await expect(komova.client.listSessions({ cursor: 'not-a-cursor' })).rejects.toThrow(/cursor is invalid/)
  })

  it.each([false, true])('resumes an ordinary fork with legacy parent metadata=%s', async (legacy) => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const id = brandString<SessionId>('ordinary-fork')
    const writer = await komova.ctx.sessionPersistence.create({
      version: SESSION_FORMAT_VERSION, id, createdAt: 1, isSeeded: true,
      cwd: process.cwd(), ...(legacy ? { parentSession: brandString<SessionId>('source') } : {}),
    }, { inheritedEventCount: SessionLogOffset(0) })
    try {
      await writer.append([{ type: 'session/end-seed', seq: SessionSeq(0), time: 1, data: { inherited: true } }])
    } finally { await writer.close() }
    await expect(komova.client.listSessions({})).resolves.toMatchObject({ sessions: [{ sessionId: id }] })
    await komova.client.resumeSession({ sessionId: id, cwd: process.cwd() })
    expect(komova.ctx.agents.get(id)?.session.header.parentSession).toBe(legacy ? 'source' : undefined)
  })

  it('filters non-resumable headers and canonical missing workspaces', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const active = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const persistence = komova.ctx.get('sessionPersistence')!
    vi.spyOn(persistence, 'list').mockResolvedValue(([
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>(active.sessionId), createdAt: 9, isSeeded: false, cwd: process.cwd() },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('subagent'), createdAt: 8, isSeeded: false, cwd: '/missing/filter', origin: 'subagent' },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('fork'), createdAt: 7, isSeeded: false, cwd: '/missing/filter', parentSession: brandString<SessionId>('parent') },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('no-cwd'), createdAt: 6, isSeeded: false },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('relative'), createdAt: 5, isSeeded: false, cwd: 'relative' },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('other'), createdAt: 4, isSeeded: false, cwd: '/missing/other' },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('valid-b'), createdAt: 3, isSeeded: false, cwd: '/missing/filter' },
      { version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('valid-a'), createdAt: 3, isSeeded: false, cwd: '/missing/filter' },
    ] satisfies SessionHeader[]).map(snapshotOf))
    // Resume authorizes through a point stat, not the list scan mocked above.
    vi.spyOn(persistence, 'stat').mockImplementation(async id => (id === brandString<SessionId>('no-cwd')
      ? snapshotOf({ version: SESSION_FORMAT_VERSION, id: brandString<SessionId>('no-cwd'), createdAt: 6, isSeeded: false })
      : undefined))

    await expect(komova.client.listSessions({ cwd: 'relative' })).rejects.toThrow(/absolute path/)
    await expect(komova.client.listSessions({ cwd: '/missing/filter' })).resolves.toEqual({
      sessions: [
        { sessionId: 'fork', cwd: '/missing/filter' },
        { sessionId: 'valid-a', cwd: '/missing/filter' },
        { sessionId: 'valid-b', cwd: '/missing/filter' },
      ],
    })
    await expect(komova.client.resumeSession({
      sessionId: 'no-cwd',
      cwd: '/missing/filter',
    })).rejects.toThrow(/cwd does not match/)
  })

  it.each([
    [null],
    [[]],
    [['not-a-number', 'id']],
    [[-1, 'id']],
    [[1, '']],
  ] as const)('rejects malformed decoded list cursors %#', async (decoded) => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const cursor = Buffer.from(JSON.stringify(decoded)).toString('base64url')
    await expect(komova.client.listSessions({ cursor })).rejects.toThrow(/cursor is invalid/)
  })

  it('rejects invalid and non-canonical cursor encodings', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    await expect(komova.client.listSessions({ cursor: '*' })).rejects.toThrow(/cursor is invalid/)
    const bytes = Buffer.from(JSON.stringify([1, 'id']))
    const canonical = bytes.toString('base64url')
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
    const nonCanonical = alphabet.split('')
      .map(char => canonical.slice(0, -1) + char)
      .find(candidate => candidate !== canonical && Buffer.from(candidate, 'base64url').equals(bytes))
    if (nonCanonical === undefined) throw new Error('expected an alternate base64url spelling')

    await expect(komova.client.listSessions({ cursor: nonCanonical })).rejects.toThrow(/cursor is invalid/)
  })

  it('rolls back new and resume when configuration discovery fails', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('persisted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const resolve = vi.spyOn(komova.ctx.llm, 'resolveCallConfig')
    resolve.mockRejectedValueOnce(new Error('catalog resolution failed'))
    await expect(komova.client.newSession({ cwd: process.cwd(), mcpServers: [] }))
      .rejects.toThrow(/Internal error/)
    expect(komova.ctx.agents.list()).toHaveLength(0)
    // The loop seeds the log through its write handle before activation fails,
    // so the rolled-back session's durable log remains; only the live agent and
    // the bridge record are rolled back.
    await expect(komova.ctx.sessionPersistence.list()).resolves.toHaveLength(1)

    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })
    resolve.mockRejectedValueOnce(new Error('resume catalog failed'))
    await expect(komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() }))
      .rejects.toThrow(/Internal error/)
    expect(komova.ctx.agents.list()).toHaveLength(0)
  })

  it('propagates non-MCP Agent factory failures and non-config selection failures', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('persisted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const create = vi.spyOn(komova.ctx.agents, 'create')
    create.mockRejectedValueOnce(new Error('factory create failed'))
    await expect(komova.client.newSession({ cwd: process.cwd(), mcpServers: [] }))
      .rejects.toThrow(/Internal error/)

    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const model = created.configOptions?.find(option => option.id === 'model')
    if (model?.type !== 'select') throw new Error('expected model options')
    const plain = model.options.flatMap(option => 'group' in option ? option.options : [option])
      .find(option => option.name === 'Mock Plain')
    if (plain === undefined) throw new Error('expected plain model')
    const resolution = vi.spyOn(komova.ctx.llm, 'resolveCallConfig').mockRejectedValue(new Error('selection failed'))
    await expect(komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'model',
      value: plain.value,
    })).rejects.toThrow(/Internal error/)
    resolution.mockRestore()

    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'persist' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })
    vi.spyOn(komova.ctx.agents, 'resume').mockRejectedValueOnce(new Error('factory resume failed'))
    await expect(komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd() }))
      .rejects.toThrow(/Internal error/)
  })

  it('lists and resumes persisted sessions after an equivalent process restart', async () => {
    const persistenceRoot = await mkdtemp(join(tmpdir(), 'kmv-acp-restart-'))
    try {
      komova = await makeBridgeKomova({ persistenceRoot, script: [textResponse('before restart')] })
      await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
      const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
      await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'first' }] })
      await komova.client.closeSession({ sessionId: created.sessionId })
      await komova.dispose()

      komova = await makeBridgeKomova({ persistenceRoot, script: [textResponse('after restart')] })
      await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
      await expect(komova.client.listSessions({})).resolves.toEqual({
        sessions: [{ sessionId: created.sessionId, cwd: process.cwd() }],
      })
      await komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd(), mcpServers: [] })
      await expect(komova.client.prompt({
        sessionId: created.sessionId,
        prompt: [{ type: 'text', text: 'second' }],
      })).resolves.toEqual({ stopReason: 'end_turn' })
    } finally {
      await komova?.dispose()
      komova = undefined
      await rm(persistenceRoot, { recursive: true, force: true })
    }
  })

  it('discovers and selects a session model through standard config options', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('plain answer')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const model = created.configOptions?.find(option => option.id === 'model')
    if (model?.type !== 'select') throw new Error('expected a model select option')
    const choices = model.options.flatMap(option => 'group' in option ? option.options : [option])
    const plain = choices.find(option => option.name === 'Mock Plain')
    if (plain === undefined) throw new Error('expected Mock Plain in the model catalog')

    const selected = await komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'model',
      value: plain.value,
    })
    expect(selected.configOptions.find(option => option.id === 'reasoning_effort')).toBeUndefined()
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'use plain' }] })

    expect(komova.adapter.requests[0]).toMatchObject({ provider: 'mock', model: 'plain' })
  })

  it('publishes complete config options when adapter topology changes', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    komova.registerCatalogProvider('other')

    await vi.waitFor(() => {
      const update = komova!.updates.find(item => item.sessionUpdate === 'config_option_update')
      expect(update).toBeDefined()
      if (update?.sessionUpdate !== 'config_option_update') return
      const model = update.configOptions.find(option => option.id === 'model')
      if (model?.type !== 'select') throw new Error('expected a model select option')
      expect(model.options.some(option => 'group' in option && option.group === 'other')).toBe(true)
    })
    expect(komova.sessionUpdates.at(-1)?.sessionId).toBe(created.sessionId)
  })

  it('does not let hung topology discovery block prompt completion or close', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('still responsive')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const original = komova.ctx.llm.listModels.bind(komova.ctx.llm)
    const blocked = Promise.withResolvers<Awaited<ReturnType<typeof original>>>()
    const listModels = vi.spyOn(komova.ctx.llm, 'listModels').mockImplementation((provider: string) => (
      provider === 'hung' ? blocked.promise : original(provider)
    ))

    try {
      komova.registerCatalogProvider('hung')
      await vi.waitFor(() => { expect(listModels).toHaveBeenCalledWith('hung') })
      await expect(komova.client.prompt({
        sessionId: created.sessionId,
        prompt: [{ type: 'text', text: 'continue while discovery is pending' }],
      })).resolves.toEqual({ stopReason: 'end_turn' })
      await expect(komova.client.closeSession({ sessionId: created.sessionId })).resolves.toEqual({})
    } finally {
      blocked.resolve([])
      listModels.mockRestore()
    }
  })

  it('publishes recoverable options when the selected adapter disappears', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    komova.registerCatalogProvider('other')
    await vi.waitFor(() => {
      expect(komova!.updates.some(update => update.sessionUpdate === 'config_option_update')).toBe(true)
    })

    komova.replacePrimaryProviders([])
    expect(komova.ctx.llm.listProviders().map(provider => provider.id)).toEqual(['other'])

    await vi.waitFor(() => {
      const configUpdates = komova!.updates.filter(item => item.sessionUpdate === 'config_option_update')
      expect(configUpdates).toHaveLength(2)
      const update = configUpdates.at(-1)
      if (update?.sessionUpdate !== 'config_option_update') throw new Error('expected config update')
      const model = update.configOptions.find(option => option.id === 'model')
      if (model?.type !== 'select') throw new Error('expected model options')
      const groups = model.options.filter(option => 'group' in option)
      expect(groups.map(group => group.group)).toEqual(['other', 'mock'])
      expect(model.currentValue).toBe('["mock","mock"]')
    })
    expect(komova.sessionUpdates.at(-1)?.sessionId).toBe(created.sessionId)
  })

  it('selects an advertised reasoning effort for the next turn', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('reasoned')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const reasoning = created.configOptions?.find(option => option.id === 'reasoning_effort')
    if (reasoning?.type !== 'select') throw new Error('expected a reasoning select option')
    const low = reasoning.options.find(option => !('group' in option) && option.name === 'Low')
    if (low === undefined || 'group' in low) throw new Error('expected Low reasoning effort')

    await komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'reasoning_effort',
      value: low.value,
    })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'reason' }] })

    expect(komova.adapter.requests[0]?.reasoningEffort).toBe('low')
  })

  it('rejects unknown config choices without changing the selected route', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('unchanged')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await expect(komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'model',
      value: 'not-advertised',
    })).rejects.toThrow(/unknown model option/)
    await expect(komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'private_option',
      value: 'anything',
    })).rejects.toThrow(/unknown session config option/)
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'go' }] })

    expect(komova.adapter.requests[0]).toMatchObject({ provider: 'mock', model: 'mock' })
  })

  it('serializes concurrent standard config changes in receive order', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('plain')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const model = created.configOptions?.find(option => option.id === 'model')
    const reasoning = created.configOptions?.find(option => option.id === 'reasoning_effort')
    if (model?.type !== 'select' || reasoning?.type !== 'select') throw new Error('expected model and reasoning options')
    const plain = model.options.flatMap(option => 'group' in option ? option.options : [option])
      .find(option => option.name === 'Mock Plain')
    const low = reasoning.options.find(option => !('group' in option) && option.name === 'Low')
    if (plain === undefined || low === undefined || 'group' in low) throw new Error('expected selectable values')

    await Promise.all([
      komova.client.setSessionConfigOption({
        sessionId: created.sessionId,
        configId: 'reasoning_effort',
        value: low.value,
      }),
      komova.client.setSessionConfigOption({
        sessionId: created.sessionId,
        configId: 'model',
        value: plain.value,
      }),
    ])
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'go' }] })

    expect(komova.adapter.requests[0]).toMatchObject({ provider: 'mock', model: 'plain' })
    expect(komova.adapter.requests[0]?.reasoningEffort).toBeUndefined()
  })

  it('checks images against the admission route and uses the latest selection when the step starts', async () => {
    komova = await makeBridgeKomova({ imageCapable: true, script: [textResponse('image accepted')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const model = created.configOptions?.find(option => option.id === 'model')
    if (model?.type !== 'select') throw new Error('expected a model option')
    const plain = model.options.flatMap(option => 'group' in option ? option.options : [option])
      .find(option => option.name === 'Mock Plain')
    if (plain === undefined) throw new Error('expected Mock Plain')
    const validationStarted = Promise.withResolvers<undefined>()
    const releaseValidation = Promise.withResolvers<undefined>()
    komova.attachments!.beforeValidate = () => {
      validationStarted.resolve(undefined)
      return releaseValidation.promise
    }

    const prompt = komova.client.prompt({
      sessionId: created.sessionId,
      prompt: [{ type: 'image', data: 'AQ==', mimeType: 'image/png' }],
    })
    await validationStarted.promise
    await komova.client.setSessionConfigOption({
      sessionId: created.sessionId,
      configId: 'model',
      value: plain.value,
    })
    releaseValidation.resolve(undefined)
    await expect(prompt).resolves.toEqual({ stopReason: 'end_turn' })

    expect(komova.adapter.requests[0]).toMatchObject({ provider: 'mock', model: 'plain' })
    komova.attachments!.beforeValidate = undefined
    await expect(komova.client.prompt({
      sessionId: created.sessionId,
      prompt: [{ type: 'image', data: 'Ag==', mimeType: 'image/png' }],
    })).rejects.toThrow(/does not declare image input/)
  })

  it('applies a mid-turn model change to the following step', async () => {
    komova = await makeBridgeKomova({ script: [oneToolCall(), textResponse('first turn'), textResponse('second turn')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    const model = created.configOptions?.find(option => option.id === 'model')
    if (model?.type !== 'select') throw new Error('expected a model select option')
    const choices = model.options.flatMap(option => 'group' in option ? option.options : [option])
    const plain = choices.find(option => option.name === 'Mock Plain')
    if (plain === undefined) throw new Error('expected Mock Plain in the model catalog')
    komova.ctx.tools.register(defineContentToolFixture({
      name: 'switch_model',
      description: 'Switch the following step to the plain model.',
      parameters: {},
      execute: async () => {
        await komova!.client.setSessionConfigOption({
          sessionId: created.sessionId,
          configId: 'model',
          value: plain.value,
        })
        return [{ type: 'text', text: 'selected' }]
      },
    }))

    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'first' }] })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'second' }] })

    expect(komova.adapter.requests.map(request => request.model)).toEqual(['mock', 'plain', 'plain'])
  })

  it('mounts a standard stdio MCP server inside the created session', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('used MCP')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const fixtureServer = fileURLToPath(new URL('../../../mcp/mcp-client/tests/fixture-server.ts', import.meta.url))
    const created = await komova.client.newSession({
      cwd: process.cwd(),
      mcpServers: [{ name: 'fixture', command: process.execPath, args: [fixtureServer], env: [] }],
    })

    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'use MCP' }] })

    expect(komova.adapter.requests[0]?.tools?.map(tool => tool.name)).toContain('mcp__fixture__add')
    await komova.client.closeSession({ sessionId: created.sessionId })
  }, 30_000)

  it('mounts a standard Streamable HTTP MCP server with request headers', async () => {
    const fixture = await startHttpMcpFixture()
    try {
      komova = await makeBridgeKomova({ script: [textResponse('used HTTP MCP')] })
      await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
      const created = await komova.client.newSession({
        cwd: process.cwd(),
        mcpServers: [{
          type: 'http',
          name: 'web',
          url: fixture.url,
          headers: [{ name: 'Authorization', value: 'Bearer acp-test' }],
        }],
      })

      await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'use HTTP MCP' }] })

      expect(komova.adapter.requests[0]?.tools?.map(tool => tool.name)).toContain('mcp__web__ping')
      expect(fixture.authorization).toContain('Bearer acp-test')
      await komova.client.closeSession({ sessionId: created.sessionId })
    } finally {
      await fixture.close()
    }
  }, 30_000)

  it('allows the same MCP server namespace in independent sessions', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const fixtureServer = fileURLToPath(new URL('../../../mcp/mcp-client/tests/fixture-server.ts', import.meta.url))
    const mcpServers = [{ name: 'fixture', command: process.execPath, args: [fixtureServer], env: [] }]

    const first = await komova.client.newSession({ cwd: process.cwd(), mcpServers })
    const second = await komova.client.newSession({ cwd: process.cwd(), mcpServers })

    await Promise.all([
      komova.client.closeSession({ sessionId: first.sessionId }),
      komova.client.closeSession({ sessionId: second.sessionId }),
    ])
  }, 30_000)

  it('validates standard MCP declarations before publishing an Agent', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const stdio = { name: 'fixture', command: process.execPath, args: [], env: [] }
    const invalidLists = [
      [stdio, stdio],
      [{ ...stdio, name: '   ' }],
      [{ ...stdio, command: 'node' }],
      [{ ...stdio, env: [{ name: 'BAD=NAME', value: 'x' }] }],
      [{ type: 'http' as const, name: 'web', url: 'file:///tmp/mcp', headers: [] }],
      [{ type: 'http' as const, name: 'web', url: 'https://example.test/mcp', headers: [{ name: 'bad header', value: 'x' }] }],
      [{ type: 'sse' as const, name: 'legacy', url: 'https://example.test/sse', headers: [] }],
      [{ type: 'acp' as const, name: 'nested', serverId: 'server-1' }],
    ]
    for (const mcpServers of invalidLists) {
      await expect(komova.client.newSession({
        cwd: process.cwd(),
        mcpServers,
      })).rejects.toThrow(/mcpServers/)
      expect(komova.ctx.agents.list()).toHaveLength(0)
    }
  })

  it('reconnects requested MCP servers when resuming a closed session', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('first'), textResponse('second')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const fixtureServer = fileURLToPath(new URL('../../../mcp/mcp-client/tests/fixture-server.ts', import.meta.url))
    const mcpServers = [{ name: 'fixture', command: process.execPath, args: [fixtureServer], env: [] }]
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'first' }] })
    await komova.client.closeSession({ sessionId: created.sessionId })

    await komova.client.resumeSession({ sessionId: created.sessionId, cwd: process.cwd(), mcpServers })
    await komova.client.prompt({ sessionId: created.sessionId, prompt: [{ type: 'text', text: 'second' }] })

    expect(komova.adapter.requests[1]?.tools?.map(tool => tool.name)).toContain('mcp__fixture__add')
  }, 30_000)

  it('leaves absent agent targets for request listeners to supply', async () => {
    komova = await makeBridgeKomova({ config: { provider: undefined, model: undefined } })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))?.options).toEqual({})
  })

  it('uses a recorded selection when ACP has no initial route', async () => {
    komova = await makeBridgeKomova({
      config: { provider: undefined, model: undefined },
      script: [textResponse('listener-routed')],
    })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const created = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    expect(created.configOptions).toEqual([])
    const agent = komova.ctx.agents.get(brandString<SessionId>(created.sessionId))!
    agent.model.select({ provider: 'mock', model: 'mock' })
    await expect(komova.client.prompt({
      sessionId: created.sessionId,
      prompt: [{ type: 'text', text: 'route me' }],
    })).resolves.toEqual({ stopReason: 'end_turn' })
    expect(komova.adapter.requests[0]).toMatchObject({ provider: 'mock', model: 'mock' })
  })

  it('concatenates text blocks without exposing protocol framing to the model', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('done')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({
      sessionId,
      prompt: [
        { type: 'text', text: 'first' },
        { type: 'text', text: ' second' },
      ],
    })

    expect(komova.adapter.requests[0]?.messages.at(-1)?.content).toEqual([{ type: 'text', text: 'first second' }])
  })

  it('admits mixed text/image prompts in wire order and logs references only', async () => {
    komova = await makeBridgeKomova({ imageCapable: true, script: [textResponse('done')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const resolve = vi.spyOn(komova.ctx.llm, 'resolveModelInfo')
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await komova.client.prompt({
      sessionId,
      prompt: [
        { type: 'text', text: 'before' },
        { type: 'image', data: 'AQ==', mimeType: 'image/png' },
        { type: 'text', text: 'between' },
        { type: 'image', data: 'Ag==', mimeType: 'image/jpeg' },
        { type: 'text', text: 'after' },
      ],
    })

    expect(resolve).toHaveBeenCalledWith('mock', 'mock', expect.any(AbortSignal))
    expect(komova.attachments?.saved.map(input => [...input.data])).toEqual([[1], [2]])
    const requestContent = komova.adapter.requests[0]?.messages.at(-1)?.content
    expect(requestContent?.map(block => block.type)).toEqual(['text', 'image', 'text', 'image', 'text'])
    expect(requestContent?.[0]).toEqual({ type: 'text', text: 'before' })
    expect(requestContent?.[2]).toEqual({ type: 'text', text: 'between' })
    expect(requestContent?.[4]).toEqual({ type: 'text', text: 'after' })
    const firstImage = requestContent?.[1]
    const secondImage = requestContent?.[3]
    if (firstImage?.type !== 'image' || secondImage?.type !== 'image') throw new Error('expected ordered image blocks')
    expect(firstImage.attachment.mediaType).toBe('image/png')
    expect(firstImage.attachment.bytes).toBe(1)
    expect(secondImage.attachment.mediaType).toBe('image/jpeg')
    expect(secondImage.attachment.bytes).toBe(1)
    const agent = komova.ctx.agents.get(brandString<SessionId>(sessionId))
    expect(JSON.stringify(agent?.session.snapshotEvents())).not.toContain('AQ==')
  })

  it('rejects a malformed image batch atomically and frees the prompt slot', async () => {
    komova = await makeBridgeKomova({ imageCapable: true, script: [textResponse('recovered')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await expect(komova.client.prompt({
      sessionId,
      prompt: [
        { type: 'image', data: 'AQ==', mimeType: 'image/png' },
        { type: 'image', data: 'not base64', mimeType: 'image/png' },
      ],
    })).rejects.toThrow(/canonical base64/)
    expect(komova.attachments?.saved).toEqual([])

    await expect(komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'retry' }] }))
      .resolves.toEqual({ stopReason: 'end_turn' })
  })

  it('reports durable image write failures as internal prompt failures', async () => {
    komova = await makeBridgeKomova({ imageCapable: true })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    vi.spyOn(komova.attachments!, 'saveImages').mockRejectedValueOnce(
      new AttachmentError('disk failed', 'ATTACHMENT_WRITE_FAILED'),
    )

    await expect(komova.client.prompt({
      sessionId,
      prompt: [{ type: 'image', data: 'AQ==', mimeType: 'image/png' }],
    })).rejects.toThrow(/unable to persist the prompt image batch/)
  })

  it('renders the deployment persona for an ACP-created agent', async () => {
    komova = await makeBridgeKomova({ persona: 'Automation persona for {{model}}.', script: [textResponse('ok')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: 'go' }] })
    const head = komova.adapter.requests[0]?.messages[0]
    expect(head?.role).toBe('system')
    expect(head?.content.some(part => part.type === 'text' && part.text.includes('Automation persona for mock.'))).toBe(true)
  })

  it('requires one absolute primary workspace', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })

    await expect(komova.client.newSession({ cwd: 'relative', mcpServers: [] })).rejects.toThrow(/absolute path/)
    await expect(komova.client.newSession({
      cwd: process.cwd(),
      mcpServers: [],
      additionalDirectories: ['/tmp/other'],
    })).rejects.toThrow(/additionalDirectories/)
    await expect(komova.client.newSession({
      cwd: process.cwd(),
      mcpServers: [],
      additionalDirectories: [],
    })).resolves.toHaveProperty('sessionId')
  })

  it('rejects empty and unadvertised image prompts before a turn starts', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })

    await expect(komova.client.prompt({ sessionId, prompt: [{ type: 'text', text: '  ' }] }))
      .rejects.toThrow(/empty prompt/)
    await expect(komova.client.prompt({
      sessionId,
      prompt: [{ type: 'image', data: '', mimeType: 'image/png' }],
    })).rejects.toThrow(/inline image prompts were not advertised/)
    expect(komova.ctx.agents.get(brandString<SessionId>(sessionId))?.session.snapshotEvents().some(event => event.type === 'turn/start')).toBe(false)
  })

  it('renders baseline resource links as textual references in the user message', async () => {
    komova = await makeBridgeKomova({ script: [textResponse('done')] })
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    const { sessionId } = await komova.client.newSession({ cwd: process.cwd(), mcpServers: [] })
    await komova.client.prompt({
      sessionId,
      prompt: [
        { type: 'text', text: 'summarize' },
        { type: 'resource_link', name: 'notes.txt', uri: 'file:///tmp/notes.txt' },
      ],
    })
    expect(komova.adapter.requests[0]?.messages.at(-1)?.content).toEqual([{
      type: 'text',
      text: 'summarize\n[resource_link name="notes.txt" uri="file:///tmp/notes.txt"]\n',
    }])
  })

  it('rejects prompts for unknown sessions and ignores unknown cancellation', async () => {
    komova = await makeBridgeKomova()
    await komova.client.initialize({ protocolVersion: PROTOCOL_VERSION, clientCapabilities: {} })
    await expect(komova.client.prompt({ sessionId: 'missing', prompt: [{ type: 'text', text: 'go' }] }))
      .rejects.toThrow(/unknown session/)
    await expect(komova.client.cancel({ sessionId: 'missing' })).resolves.toBeUndefined()
  })
})
