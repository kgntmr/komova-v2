/**
 * Behaviour of the session-commands plugin: the addressed gate, `/stop` thread selection, `/clear`+`/new` resets,
 * `/status`, `/help`, kmv command passthrough, permissions, locale and the redelivery contract of the core waterfall.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@komova/cordis'
import { h, normalize } from '@komova/cordis-plugin-im-core'
import type { Agent } from '@komova/kmv-agent'
import type { ImMessageEvent, ImSessionRecord, ImSessionSpec } from '@komova/kmv-im/src/api.ts'
import { ImChatKey, ImMessageKey, ImSourceId } from '@komova/kmv-im/src/api.ts'
import { BY } from '../src/commands.ts'
import { Config } from '../src/config.ts'
import * as sessionCommandsPlugin from '../src/index.ts'
import { boot, COMPOSITION, delivery } from '../../im/tests/support/sessions-komova.ts'
import {
  bootCommands, cleanAll, inbound, CHAT, THREAD_CHAT, type CommandsKomova,
} from './support/komova.ts'

afterEach(cleanAll)

const CHAT_KEY = ImChatKey('fake:bot', CHAT.id)
const THREAD_CHAT_KEY = ImChatKey('fake:bot', THREAD_CHAT.id)
const OTHER_CHAT = ImChatKey('fake:bot', 'other')

/** The session of the test chat, owned by the default dispatcher. */
function spec(patch: Partial<ImSessionSpec> = {}): ImSessionSpec {
  return {
    key: 'im:dispatcher',
    owner: 'dispatcher',
    composition: COMPOSITION,
    chat: CHAT_KEY,
    ...patch,
  }
}

/** Ensure the dispatcher session of the test chat. */
async function ensureShared(komova: CommandsKomova, patch: Partial<ImSessionSpec> = {}): Promise<ImSessionRecord> {
  return komova.base.host.ensure(spec(patch))
}

/** Start a running turn on one session and resolve once its request reached the scripted model. */
async function running(komova: CommandsKomova, record: ImSessionRecord, id: string = record.key): Promise<Agent> {
  await komova.base.host.deliver(record.key, delivery('followup', 'work', id))
  const agent = await komova.base.host.agent(record.sessionId)
  await vi.waitFor(() => { expect(agent.status).toBe('running') })
  return agent
}

/** The content of the last reply, as lines. */
function lines(komova: CommandsKomova): string[] {
  const content = komova.replies.at(-1)?.content
  if (content === undefined) throw new Error('the plugin did not reply')
  return String(content).split('\n')
}

/** The text of the last reply when it is one string. */
function text(komova: CommandsKomova): string {
  const [only, ...rest] = lines(komova)
  expect(rest).toEqual([])
  return only!
}

describe('routing', () => {
  it('ignores messages without a command, and commands in groups that do not address the bot', async () => {
    const komova = await bootCommands()
    const plain = inbound('hello there')
    await komova.receive(plain)
    expect(komova.outcome(plain.id)).toEqual({ kind: 'ignored' })

    const unaddressed = inbound('/stop', { mentions: { self: false, all: false, users: [] } })
    await komova.receive(unaddressed)
    expect(komova.outcome(unaddressed.id)).toEqual({ kind: 'ignored' })
    expect(komova.replies).toEqual([])
  })

  it('answers a direct-chat command without a mention', async () => {
    const komova = await bootCommands()
    const direct = inbound('/help', { chat: { id: 'dm', type: 'direct' }, mentions: { self: false, all: false, users: [] } })
    await komova.receive(direct)
    expect(komova.outcome(direct.id)).toMatchObject({ kind: 'handled', by: BY })
    expect(lines(komova)[0]).toBe('Commands:')
    expect(normalize(komova.replies.at(-1)!.content).children.map(String).join('')).toContain('Commands:\n/')
  })

  it('passes unknown and unconfigured commands to the next listener', async () => {
    const komova = await bootCommands({ commands: { passthrough: ['compact'] } })
    const unknown = inbound('/deploy now')
    await komova.receive(unknown)
    expect(komova.outcome(unknown.id)).toEqual({ kind: 'ignored' })
    expect(komova.replies).toEqual([])
  })

  it('records its outcome so a redelivery of the same event does not run again', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    const message = inbound('/status')
    await komova.receive(message)
    expect(komova.outcome(message.id)).toMatchObject({ kind: 'handled', by: BY })
    expect(komova.replies).toHaveLength(1)

    await komova.receive(message)
    expect(komova.replies).toHaveLength(1)
    expect(komova.store.after(CHAT_KEY, 0, 10)).toHaveLength(1)
  })
})

describe('/stop', () => {
  it('stops only the thread chat session when the message arrives in that thread chat', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)
    const task = await ensureShared(komova, {
      key: 'task:1', owner: 'tasks', chat: THREAD_CHAT_KEY,
    })
    const foreign = await komova.base.host.ensure(spec({
      key: 'conv:other', chat: OTHER_CHAT,
    }))
    const keep = komova.base.model.gate()
    const sharedAgent = await running(komova, shared)
    const taskAgent = await running(komova, task)
    const foreignAgent = await running(komova, foreign)

    const message = inbound('/stop', { chat: THREAD_CHAT })
    await komova.receive(message)

    await taskAgent.whenIdle()
    expect(taskAgent.status).toBe('idle')
    expect(sharedAgent.status).toBe('running')
    expect(foreignAgent.status).toBe('running')
    expect(text(komova)).toBe('Stopped 1 conversation(s).')
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY, sessions: [task.sessionId] })

    keep()
    await sharedAgent.whenIdle()
    await foreignAgent.whenIdle()
  })

  it('stops every running session of the chat', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)
    const idle = await ensureShared(komova, { key: 'task:idle', owner: 'tasks', chat: CHAT_KEY })
    const task = await ensureShared(komova, { key: 'task:2', owner: 'tasks', chat: CHAT_KEY })
    const keep = komova.base.model.gate()
    const agents = [await running(komova, shared), await running(komova, task)]

    const message = inbound('/stop')
    await komova.receive(message)

    await Promise.all(agents.map(agent => agent.whenIdle()))
    expect(text(komova)).toBe('Stopped 2 conversation(s).')
    expect(komova.outcome(message.id)).toEqual({
      kind: 'handled', by: BY, sessions: [shared.sessionId, task.sessionId],
    })
    keep()
    void idle
  })

  it('reports nothing to stop when nothing is running', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    const message = inbound('/stop')
    await komova.receive(message)
    expect(text(komova)).toBe('No conversation is running.')
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY })
  })

  it('does not touch parent chat sessions when /stop arrives in a thread chat with no session of its own', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)
    const keep = komova.base.model.gate()
    const agent = await running(komova, shared)

    const message = inbound('/stop', { chat: THREAD_CHAT })
    await komova.receive(message)

    expect(agent.status).toBe('running')
    expect(text(komova)).toBe('No conversation is running.')
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY })
    keep()
    await agent.whenIdle()
  })

  it('replays the original /stop reply and outcome when store.settle fails after stopping the session', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)
    const keep = komova.base.model.gate()
    const agent = await running(komova, shared)

    const settle = komova.store.settle.bind(komova.store)
    let failOnce = true
    vi.spyOn(komova.store, 'settle').mockImplementation(async (key, outcome) => {
      if (failOnce) {
        failOnce = false
        throw new Error('settle blip')
      }
      return settle(key, outcome)
    })

    const stopMsg = inbound('/stop')
    await komova.receive(stopMsg)
    await agent.whenIdle()
    expect(komova.outcome(stopMsg.id)).toBeUndefined()
    expect(komova.replies).toHaveLength(1)
    expect(text(komova)).toBe('Stopped 1 conversation(s).')

    // The session is now idle; pumping the pending `/stop` replays the persisted reply instead of recomputing
    // `'没有正在运行的会话。'` (which would fail `ImSender` with an `operationId` conflict and wedge the chat).
    komova.intake.pump()
    await komova.intake.idle()
    expect(komova.replies).toHaveLength(1)
    expect(komova.outcome(stopMsg.id)).toEqual({ kind: 'handled', by: BY, sessions: [shared.sessionId] })

    // Subsequent messages in the chat drain normally behind the settled command.
    const followUp = inbound('/status')
    await komova.receive(followUp)
    expect(komova.outcome(followUp.id)).toEqual({ kind: 'handled', by: BY, sessions: [shared.sessionId] })
    keep()
  })

  it('stops a source dispatcher session from a second non-default chat without duplicate-stopping in its default chat', async () => {
    const komova = await bootCommands()
    const dispatcher = await ensureShared(komova, {
      key: 'im:dispatcher:team',
      owner: 'dispatcher',
      chat: CHAT_KEY,
    })
    const localOther = await ensureShared(komova, {
      key: 'task:other',
      owner: 'tasks',
      chat: OTHER_CHAT,
    })
    const keep = komova.base.model.gate()
    const dispatcherAgent = await running(komova, dispatcher)
    const otherAgent = await running(komova, localOther)

    // `/stop` in chat B stops both chat B's local session and the source dispatcher whose default chat is chat A.
    const fromOther = inbound('/stop', { chat: { id: 'other', type: 'group' } })
    await komova.receive(fromOther)
    await Promise.all([dispatcherAgent.whenIdle(), otherAgent.whenIdle()])
    expect(dispatcherAgent.status).toBe('idle')
    expect(otherAgent.status).toBe('idle')
    expect(text(komova)).toBe('Stopped 2 conversation(s).')
    expect(komova.outcome(fromOther.id)).toEqual({
      kind: 'handled', by: BY, sessions: [localOther.sessionId, dispatcher.sessionId],
    })

    // `/stop` in chat A (the dispatcher's default chat) deduplicates the dispatcher instead of stopping it twice.
    const againAgent = await running(komova, dispatcher, `${dispatcher.key}:2`)
    const stopSpy = vi.spyOn(komova.base.host, 'stop')
    const fromDefault = inbound('/stop')
    await komova.receive(fromDefault)
    await againAgent.whenIdle()
    expect(stopSpy).toHaveBeenCalledTimes(1)
    expect(stopSpy).toHaveBeenCalledWith('im:dispatcher:team')
    expect(text(komova)).toBe('Stopped 1 conversation(s).')
    expect(komova.outcome(fromDefault.id)).toEqual({
      kind: 'handled', by: BY, sessions: [dispatcher.sessionId],
    })
    stopSpy.mockRestore()

    // `/clear` and `/status` stay scoped to sessions whose default chat matches the command chat.
    const clearOther = inbound('/clear', { chat: { id: 'other', type: 'group' } })
    await komova.receive(clearOther)
    expect(text(komova)).toBe('No conversation to reset.')
    expect(komova.base.host.get('im:dispatcher:team')?.generation).toBe(0)

    keep()
  })

  it('ignores a non-dispatcher session holding the source dispatcher key when /stop arrives in another chat', async () => {
    const komova = await bootCommands()
    const squatter = await ensureShared(komova, {
      key: 'im:dispatcher:team',
      owner: 'other-plugin',
      chat: CHAT_KEY,
    })
    const keep = komova.base.model.gate()
    const agent = await running(komova, squatter)

    const fromOther = inbound('/stop', { chat: { id: 'other', type: 'group' } })
    await komova.receive(fromOther)
    expect(agent.status).toBe('running')
    expect(text(komova)).toBe('No conversation is running.')
    expect(komova.outcome(fromOther.id)).toEqual({ kind: 'handled', by: BY })

    keep()
    await agent.whenIdle()
  })
})

describe('/clear and /new', () => {
  it('resets the resettable sessions of the chat and leaves other owners and thread chats alone', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)
    const oneshot = await ensureShared(komova, {
      key: 'oneshot:1', owner: 'oneshot', chat: CHAT_KEY,
    })
    const threadWorker = await ensureShared(komova, {
      key: 'task:1', owner: 'dispatcher', chat: THREAD_CHAT_KEY,
    })
    const message = inbound('/clear')
    await komova.receive(message)

    expect(text(komova)).toBe('Reset 1 conversation(s); the next turn starts from a fresh context.')
    expect(komova.base.resets).toEqual([{ record: shared, reason: 'session-commands:/clear' }])
    expect(komova.base.host.get(shared.key)?.generation).toBe(1)
    expect(komova.base.host.get(oneshot.key)).toBe(oneshot)
    expect(komova.base.host.get(threadWorker.key)).toBe(threadWorker)
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY, sessions: [shared.sessionId] })
  })

  it('names the command in the reset reason and reports when nothing is resettable', async () => {
    const komova = await bootCommands({ commands: { resettable: [] } })
    await ensureShared(komova)
    const nothing = inbound('/new')
    await komova.receive(nothing)
    expect(text(komova)).toBe('No conversation to reset.')
    expect(komova.base.resets).toEqual([])

    const other = await bootCommands()
    const record = await ensureShared(other)
    const reset = inbound('/new')
    await other.receive(reset)
    expect(other.base.resets).toEqual([{ record, reason: 'session-commands:/new' }])
  })

  it('retries an unsettled /clear without resetting a newer generation or publishing a second reply', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)

    // The reset and reply succeed on the first attempt, then `store.settle` fails so the command stays pending.
    const settle = komova.store.settle.bind(komova.store)
    let failOnce = true
    vi.spyOn(komova.store, 'settle').mockImplementation(async (key, outcome) => {
      if (failOnce) {
        failOnce = false
        throw new Error('storage blip')
      }
      return settle(key, outcome)
    })

    const clear = inbound('/clear')
    await komova.receive(clear)
    expect(komova.outcome(clear.id)).toBeUndefined()
    const gen1 = komova.base.host.get(shared.key)!
    expect(gen1.generation).toBe(1)
    expect(komova.replies).toHaveLength(1)
    expect(komova.replies[0]?.options).toEqual({ operationId: `${BY}:reply:fake:bot|${clear.id}` })

    // Another chat bound to the shared session starts a turn on generation 1 before the intake retries `/clear`.
    const keep = komova.base.model.gate()
    const gen1Agent = await running(komova, gen1)

    komova.intake.pump()
    await komova.intake.idle()

    expect(komova.base.host.get(shared.key)?.generation).toBe(1)
    expect(gen1Agent.status).toBe('running')
    expect(komova.replies).toHaveLength(1)
    expect(komova.outcome(clear.id)).toEqual({ kind: 'handled', by: BY, sessions: [shared.sessionId] })

    keep()
    await gen1Agent.whenIdle()
  })

  it('leaves a newly advanced generation alone when an in-flight reset finishes ahead of /clear', async () => {
    const komova = await bootCommands()
    const shared = await ensureShared(komova)
    const dispose = komova.base.agents.dispose.bind(komova.base.agents)
    let releaseDispose = (): void => {}
    const held = new Promise<void>((resolve) => { releaseDispose = resolve })
    const slow = vi.spyOn(komova.base.agents, 'dispose').mockImplementationOnce(async (sessionId) => {
      await held
      await dispose(sessionId)
    })

    // Start an earlier reset and hold it inside `dispose` so `forChat` still sees generation 0 when `/clear` arrives.
    const earlier = komova.base.host.reset(shared.key, 'earlier')
    await vi.waitFor(() => { expect(slow).toHaveBeenCalled() })

    const clear = inbound('/clear')
    const receiving = komova.receive(clear)
    await new Promise(resolve => setTimeout(resolve, 10))
    releaseDispose()
    await Promise.all([earlier, receiving])

    expect(komova.base.host.get(shared.key)?.generation).toBe(1)
    expect(komova.base.resets).toHaveLength(1)
    expect(text(komova)).toBe('No conversation to reset.')
    expect(komova.outcome(clear.id)).toEqual({ kind: 'handled', by: BY })
    slow.mockRestore()
  })
})

describe('/status', () => {
  it('reports an idle session, its age and its empty queue', async () => {
    const komova = await bootCommands()
    const record = await ensureShared(komova)
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const base = Date.now()
      vi.setSystemTime(base + 5_000)
      const seconds = inbound('/status')
      await komova.receive(seconds)
      expect(lines(komova)).toEqual([
        `Conversation: ${record.sessionId}`, 'Model: mock', 'State: idle', 'Queued: 0', 'Last active: 5s ago',
      ])
      expect(komova.base.model.requests).toEqual([])

      vi.setSystemTime(base + 90_000)
      await komova.receive(inbound('/status'))
      expect(lines(komova).at(-1)).toBe('Last active: 1m ago')

      vi.setSystemTime(base + 3_700_000)
      await komova.receive(inbound('/status'))
      expect(lines(komova).at(-1)).toBe('Last active: 1h ago')
    } finally {
      vi.useRealTimers()
    }
  })

  it('reports a running session and the deliveries queued behind its turn', async () => {
    const komova = await bootCommands()
    const record = await ensureShared(komova)
    const keep = komova.base.model.gate()
    const agent = await running(komova, record)
    await komova.base.host.deliver(record.key, delivery('followup', 'later', 'later'))

    const message = inbound('/status')
    await komova.receive(message)
    expect(lines(komova).slice(2, 4)).toEqual(['State: running', 'Queued: 1'])
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY, sessions: [record.sessionId] })
    keep()
    await agent.whenIdle()
  })

  it('reports a chat without a session', async () => {
    const komova = await bootCommands()
    await komova.receive(inbound('/status'))
    expect(text(komova)).toBe('This chat has no conversation yet.')
  })
})

describe('/help', () => {
  it('lists the built-ins plus the registered passthrough commands', async () => {
    const komova = await bootCommands({ commands: { passthrough: ['compact'] } })
    await ensureShared(komova)
    komova.ctx.commands.register({ name: 'compact', description: 'Compact history', handler: () => ({ kind: 'success' }) })
    komova.ctx.commands.register({ name: 'other', description: 'Not exposed', handler: () => ({ kind: 'success' }) })

    const message = inbound('/help')
    await komova.receive(message)
    const listed = lines(komova)
    expect(listed[0]).toBe('Commands:')
    expect(listed).toContain('/stop — Stop the running conversation')
    expect(listed).toContain('/help — Show this help')
    expect(listed).toContain('/compact — Compact history')
    expect(listed).not.toContain('/other — Not exposed')
    expect(komova.outcome(message.id)).toMatchObject({ kind: 'handled', by: BY })
  })

  it('lists configured passthrough names even without a session', async () => {
    const komova = await bootCommands({ commands: { passthrough: ['compact', 'ghost', 'status'] } })
    await komova.receive(inbound('/help'))
    const listed = lines(komova)
    expect(listed).toContain('/compact')
    expect(listed).toContain('/ghost')
    expect(listed.filter(line => line.includes(' — '))).toHaveLength(5)
    // A configured name that is also built in is described once, by the built-in entry.
    expect(listed.filter(line => line === '/status')).toHaveLength(0)
  })
})

describe('passthrough', () => {
  it('executes the registered command on the home session with the typed input', async () => {
    const komova = await bootCommands()
    const record = await ensureShared(komova)
    const seen: { agent: Agent; rawInput: string; signal: AbortSignal }[] = []
    komova.ctx.commands.register({
      name: 'compact',
      description: 'Compact history',
      handler: (invocation) => {
        seen.push({ agent: invocation.agent, rawInput: invocation.rawInput, signal: invocation.signal })
        return { kind: 'success', text: 'Compacted 3 items.' }
      },
    })

    const message = inbound('/compact  keep the summary')
    await komova.receive(message)

    expect(seen).toHaveLength(1)
    expect(seen[0]!.agent.id).toBe(record.sessionId)
    expect(seen[0]!.rawInput).toBe('  keep the summary')
    expect(seen[0]!.signal.aborted).toBe(false)
    expect(text(komova)).toBe('Compacted 3 items.')
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY, sessions: [record.sessionId] })
    expect(seen[0]!.agent.session.snapshotEvents().map(event => event.type))
      .toContain('command/run')
  })

  it('forwards a multi-paragraph normalized command with the paragraph newline preserved', async () => {
    const komova = await bootCommands()
    const record = await ensureShared(komova)
    const seen: string[] = []
    komova.ctx.commands.register({
      name: 'compact',
      description: 'Compact history',
      handler: (invocation) => {
        seen.push(invocation.rawInput)
        return { kind: 'success', text: 'Compacted.' }
      },
    })

    const message = inbound('', {
      content: normalize(h('message', h('p', h.text('/compact')), h('p', h.text('keep the summary')))),
    })
    await komova.receive(message)

    expect(seen).toEqual(['\nkeep the summary'])
    expect(text(komova)).toBe('Compacted.')
    expect(komova.outcome(message.id)).toEqual({ kind: 'handled', by: BY, sessions: [record.sessionId] })
  })

  it('relays the failure text of a failing command', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    komova.ctx.commands.register({
      name: 'compact', description: 'Compact history', handler: () => ({ kind: 'error', text: 'nothing to compact' }),
    })
    await komova.receive(inbound('/compact'))
    expect(text(komova)).toBe('nothing to compact')
  })

  it('reports a silent success', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    komova.ctx.commands.register({ name: 'compact', description: 'Compact history', handler: () => ({ kind: 'success' }) })
    await komova.receive(inbound('/compact'))
    expect(text(komova)).toBe('Done.')
  })

  it('passes a configured but unregistered name on to the next listener', async () => {
    const komova = await bootCommands({ commands: { passthrough: ['ghost'] } })
    await ensureShared(komova)
    const message = inbound('/ghost')
    await komova.receive(message)
    expect(komova.outcome(message.id)).toEqual({ kind: 'ignored' })
    expect(komova.replies).toEqual([])
  })

  it('reports when the chat has no session to run the command on', async () => {
    const komova = await bootCommands()
    await komova.receive(inbound('/compact'))
    expect(text(komova)).toBe('This chat has no conversation yet.')
  })
})

describe('permissions', () => {
  it('restricts privileged commands to the configured admins', async () => {
    const komova = await bootCommands({
      commands: { allow: 'admins', admins: ['admin-user', 'fake:bot|other-user'] },
    })
    await ensureShared(komova)

    const denied = inbound('/stop')
    await komova.receive(denied)
    expect(text(komova)).toBe('You are not allowed to run this command.')
    expect(komova.outcome(denied.id)).toEqual({ kind: 'handled', by: BY })

    await komova.receive(inbound('/status'))
    expect(lines(komova)[2]).toBe('State: idle')

    await komova.receive(inbound('/stop', { sender: { id: 'admin-user', name: 'Admin' } }))
    expect(text(komova)).toBe('No conversation is running.')

    await komova.receive(inbound('/clear', { sender: { id: 'other-user', name: 'Other' } }))
    expect(text(komova)).toBe('Reset 1 conversation(s); the next turn starts from a fresh context.')
  })

  it('lets every sender act by default', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    await komova.receive(inbound('/clear'))
    expect(komova.base.resets).toHaveLength(1)
  })
})

describe('locale', () => {
  it('answers in English when configured', async () => {
    const komova = await bootCommands({ commands: { locale: 'en' } })
    await ensureShared(komova)
    await komova.receive(inbound('/stop'))
    expect(text(komova)).toBe('No conversation is running.')
    await komova.receive(inbound('/help'))
    expect(lines(komova)).toContain('/stop — Stop the running conversation')
    await komova.receive(inbound('/clear'))
    expect(text(komova)).toBe('Reset 1 conversation(s); the next turn starts from a fresh context.')
    await komova.receive(inbound('/status'))
    expect(lines(komova)[2]).toBe('State: idle')
  })
})

describe('lifecycle', () => {
  it('aborts in-flight passthrough commands when the plugin is disposed', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    const signals: AbortSignal[] = []
    komova.ctx.commands.register({
      name: 'compact',
      description: 'Compact history',
      handler: (invocation) => {
        signals.push(invocation.signal)
        return { kind: 'success', text: 'done' }
      },
    })
    await komova.receive(inbound('/compact'))
    expect(signals[0]!.aborted).toBe(false)
    await komova.close()
    expect(signals[0]!.aborted).toBe(true)
  })

  it('replays persisted command receipts across restarts and prunes receipts older than retentionMs', async () => {
    const first = await bootCommands({ commands: { retentionMs: 60_000 } })
    const shared = await ensureShared(first)
    const expiredHelp = inbound('/help')
    await first.receive(expiredHelp)

    const keep = first.base.model.gate()
    const agent = await running(first, shared)
    const settle = first.store.settle.bind(first.store)
    let failOnce = true
    vi.spyOn(first.store, 'settle').mockImplementation(async (key, outcome) => {
      if (failOnce) {
        failOnce = false
        throw new Error('crash before settle')
      }
      return settle(key, outcome)
    })

    const pendingStop = inbound('/stop')
    await first.receive(pendingStop)
    await agent.whenIdle()
    keep()
    expect(first.outcome(pendingStop.id)).toBeUndefined()

    const commandsTable = first.base.pool.media.get('im_session_commands')?.tables.get('commands')
    const expiredKey = ImMessageKey('fake:bot', expiredHelp.id)
    const stopKey = ImMessageKey('fake:bot', pendingStop.id)
    expect(commandsTable?.has(expiredKey)).toBe(true)
    expect(commandsTable?.has(stopKey)).toBe(true)
    commandsTable?.set(expiredKey, {
      ...(commandsTable.get(expiredKey) as Record<string, unknown>),
      createdAt: 0,
    })
    await first.close()

    const second = await bootCommands({
      pool: first.base.pool,
      root: first.base.root,
      commands: { retentionMs: 60_000 },
    })
    second.intake.pump()
    await second.intake.idle()

    const reopenedTable = second.base.pool.media.get('im_session_commands')?.tables.get('commands')
    expect(reopenedTable?.has(expiredKey)).toBe(false)
    expect(reopenedTable?.has(stopKey)).toBe(true)
    expect(second.outcome(pendingStop.id)).toEqual({ kind: 'handled', by: BY, sessions: [shared.sessionId] })
    expect(text(second)).toBe('Stopped 1 conversation(s).')
  })

  it('settles a pending command receipt as unknown on replay without re-running /stop on a newer turn', async () => {
    const first = await bootCommands()
    const shared = await ensureShared(first)
    const stopFrame = inbound('/stop')
    const stopKey = ImMessageKey('fake:bot', stopFrame.id)

    // Fail `store.settle` so the message stays pending in `im_messages`, and leave the command receipt `pending`
    // (as if the process crashed after persisting intent and running `/stop`, before `done` could be written).
    vi.spyOn(first.store, 'settle').mockRejectedValueOnce(new Error('crash before settle'))
    await first.receive(stopFrame)
    await first.intake.idle()
    first.base.pool.media.get('im_session_commands')?.tables.get('commands')?.set(stopKey, {
      status: 'pending',
      reply: '',
      sessions: [shared.sessionId],
      createdAt: Date.now(),
    })
    await first.close()

    const second = await bootCommands({
      pool: first.base.pool,
      root: first.base.root,
      commands: { retentionMs: 60_000 },
    })
    const stopSpy = vi.spyOn(second.base.ctx.im.sessions, 'stop')
    second.intake.pump()
    await second.intake.idle()

    expect(stopSpy).not.toHaveBeenCalled()
    expect(second.outcome(stopFrame.id)).toEqual({ kind: 'handled', by: BY, sessions: [shared.sessionId] })
    expect(text(second)).toContain('This command was already started before')
    expect(second.base.pool.media.get('im_session_commands')?.tables.get('commands')?.get(stopKey)).toMatchObject({
      status: 'done',
    })
  })

  it('prunes expired pending receipts on reopen so they are not settled as interrupted', async () => {
    const first = await bootCommands()
    const shared = await ensureShared(first)
    const stopFrame = inbound('/stop')
    const stopKey = ImMessageKey('fake:bot', stopFrame.id)

    vi.spyOn(first.store, 'settle').mockRejectedValueOnce(new Error('crash before settle'))
    await first.receive(stopFrame)
    await first.intake.idle()
    first.base.pool.media.get('im_session_commands')?.tables.get('commands')?.set(stopKey, {
      status: 'pending',
      reply: '',
      sessions: [shared.sessionId],
      createdAt: 0,
    })
    await first.close()

    const second = await bootCommands({
      pool: first.base.pool,
      root: first.base.root,
      commands: { retentionMs: 60_000 },
    })
    // Reopening pruned the expired `pending` row; re-running `/stop` executes cleanly instead of replying interrupted.
    second.intake.pump()
    await second.intake.idle()
    expect(text(second)).toBe('No conversation is running.')
  })

  it('rolls back the pending receipt when passthrough execute() returns undefined so retries pass through', async () => {
    const komova = await bootCommands({
      commands: { passthrough: ['compact'] },
    })
    komova.ctx.commands.register({ name: 'compact', description: 'Compact context', handler: () => ({ kind: 'success' }) })
    await ensureShared(komova)
    // Simulate a command disappearing between `list(agent)` and `execute(...)`.
    vi.spyOn(komova.base.ctx.commands, 'execute').mockResolvedValue(undefined)

    const msg = inbound('/compact')
    await komova.receive(msg)
    const key = ImMessageKey('fake:bot', msg.id)
    expect(komova.base.pool.media.get('im_session_commands')?.tables.get('commands')?.get(key)).toBeUndefined()
    expect(komova.outcome(msg.id)).toEqual({ kind: 'ignored' })
  })

  it('serializes concurrent dispatches of one message key and recovers after a reply failure', async () => {
    const komova = await bootCommands()
    await ensureShared(komova)
    const seenReplies: unknown[] = []
    let releaseFirstReply!: () => void
    const firstReplyGate = new Promise<void>((resolve) => { releaseFirstReply = resolve })
    let calls = 0

    const makeEvent = (
      key: string,
      commandName: string,
      replyImpl: (content: unknown) => Promise<{ status: 'confirmed' }>,
    ): ImMessageEvent => ({
      message: {
        key: ImMessageKey('fake:bot', key),
        seq: 1,
        chat: { key: CHAT_KEY, bot: 'fake:bot', ref: CHAT, source: ImSourceId('team') },
        sender: { id: 'user-1', name: 'User', self: false },
        content: h('message', h.text(`/${commandName}`)),
        text: `/${commandName}`,
        mentions: { self: true, all: false, users: [] },
        addressed: true,
        command: { name: commandName, rawInput: '' },
        time: 1000,
        via: 'platform',
      },
      source: { id: 'team', bot: 'fake:bot', writable: true, store: 'all' },
      bot: komova.bot,
      reply: replyImpl,
      send: replyImpl,
      deliver: async () => {},
    })

    const concurrentEvent = makeEvent('m-concurrent', 'status', async (content) => {
      calls++
      if (calls === 1) await firstReplyGate
      seenReplies.push(content)
      return { status: 'confirmed' }
    })
    const firstRun = komova.ctx.waterfall('im/message', concurrentEvent, async () => ({ kind: 'ignored' }))
    const secondRun = komova.ctx.waterfall('im/message', concurrentEvent, async () => ({ kind: 'ignored' }))
    await vi.waitFor(() => { expect(calls).toBe(1) })
    releaseFirstReply()
    const [out1, out2] = await Promise.all([firstRun, secondRun])
    expect(out1.kind).toBe('handled')
    expect(out2.kind).toBe('handled')
    expect(seenReplies).toHaveLength(2)
    expect(seenReplies[0]).toEqual(seenReplies[1])

    // A transient reply rejection releases the message chain cleanly so the next attempt replays the saved receipt.
    let failReply = true
    const flakyEvent = makeEvent('m-flaky-reply', 'status', async () => {
      if (failReply) {
        failReply = false
        throw new Error('network down')
      }
      return { status: 'confirmed' }
    })
    await expect(komova.ctx.waterfall('im/message', flakyEvent, async () => ({ kind: 'ignored' })))
      .rejects.toThrow(/network down/)
    await expect(komova.ctx.waterfall('im/message', flakyEvent, async () => ({ kind: 'ignored' })))
      .resolves.toMatchObject({ kind: 'handled', by: BY })
  })

  it('propagates receipt-store open failures to both plugin startup and waiting dispatches', async () => {
    const base = await bootCommands()
    const ctx = new Context()
    let enteredOpen!: () => void
    const openEntered = new Promise<void>((resolve) => { enteredOpen = resolve })
    let rejectOpen!: (error: Error) => void
    const openGate = new Promise<never>((_resolve, reject) => { rejectOpen = reject })
    ctx.provide('im', { sessions: { forChat: () => [] } })
    ctx.provide('commands', { list: () => [] })
    ctx.provide('agents', {} as Context['agents'])
    ctx.provide('storageDomain', {
      open: async () => {
        enteredOpen()
        return openGate
      },
    })

    const mounting = ctx.plugin(sessionCommandsPlugin, Config({}))
    await openEntered
    const earlyEvent: ImMessageEvent = {
      message: {
        key: ImMessageKey('fake:bot', 'm-early-fail'),
        seq: 1,
        chat: { key: CHAT_KEY, bot: 'fake:bot', ref: CHAT, source: ImSourceId('team') },
        sender: { id: 'user-1', name: 'User', self: false },
        content: h('message', h.text('/help')),
        text: '/help',
        mentions: { self: true, all: false, users: [] },
        addressed: true,
        command: { name: 'help', rawInput: '' },
        time: 1000,
        via: 'platform',
      },
      source: { id: 'team', bot: 'fake:bot', writable: true, store: 'all' },
      bot: base.bot,
      reply: async () => ({ status: 'confirmed' }),
      send: async () => ({ status: 'confirmed' }),
      deliver: async () => {},
    }
    const earlyDispatch = ctx.waterfall('im/message', earlyEvent, async () => ({ kind: 'ignored' }))

    rejectOpen(new Error('receipt db offline'))
    await expect(mounting).rejects.toThrow(/receipt db offline/)
    await expect(earlyDispatch).rejects.toThrow(/receipt db offline/)
    await ctx.fiber.dispose()
  })

  it('closes the receipt domain and allows clean remount when unloaded while storageDomain.open is pending', async () => {
    const base = await boot({ withoutStart: true })
    const ctx = base.ctx
    ctx.provide('im', { sessions: { forChat: () => [] } })
    ctx.provide('commands', { list: () => [] })

    const realOpen = ctx.storageDomain.open.bind(ctx.storageDomain)
    let enteredOpen!: () => void
    const openEntered = new Promise<void>((resolve) => { enteredOpen = resolve })
    let releaseOpen!: () => void
    const openGate = new Promise<void>((resolve) => { releaseOpen = resolve })
    let pauseFirstOpen = true
    vi.spyOn(ctx.storageDomain, 'open').mockImplementation(async (spec) => {
      const opened = await realOpen(spec)
      if (pauseFirstOpen) {
        pauseFirstOpen = false
        enteredOpen()
        await openGate
      }
      return opened
    })

    const sub = ctx.plugin(sessionCommandsPlugin, Config({}))
    await openEntered
    const disposing = sub.dispose()
    releaseOpen()
    await disposing

    // The domain opened during the cancelled startup was closed, so mounting again succeeds without `already-open`.
    const remounted = await ctx.plugin(sessionCommandsPlugin, Config({}))
    await remounted.dispose()
    await ctx.fiber.dispose()
  })

  it('settles ready and unblocks in-flight handle calls even when domain.close() throws during startup failure', async () => {
    const base = await boot({ withoutStart: true })
    const ctx = base.ctx
    ctx.provide('im', { sessions: { forChat: () => [] } })
    ctx.provide('commands', { list: () => [] })
    const warn = vi.spyOn(ctx.logger, 'warn').mockImplementation(() => {})

    const realOpen = ctx.storageDomain.open.bind(ctx.storageDomain)
    let releasePrune!: () => void
    const pruneGate = new Promise<void>((resolve) => { releasePrune = resolve })
    let enteredPrune!: () => void
    const pruneEntered = new Promise<void>((resolve) => { enteredPrune = resolve })
    vi.spyOn(ctx.storageDomain, 'open').mockImplementation(async (spec) => {
      const domain = await realOpen(spec)
      vi.spyOn(domain, 'table').mockImplementation(() => ({
        entries: () => {
          enteredPrune()
          throw new Error('corrupt receipts table')
        },
        delete: async () => {
          await pruneGate
        },
      }) as never)
      vi.spyOn(domain, 'close').mockRejectedValue(new Error('close failed'))
      return domain
    })

    const sub = ctx.plugin(sessionCommandsPlugin, Config({}))
    await pruneEntered
    const earlyEvent: ImMessageEvent = {
      message: {
        key: ImMessageKey('fake:bot', 'early-close-err'),
        seq: 1,
        chat: { key: CHAT_KEY, bot: 'fake:bot', ref: CHAT, source: ImSourceId('team') },
        sender: { id: 'user-1', name: 'User', self: false },
        content: h('message', h.text('/help')),
        text: '/help',
        mentions: { self: true, all: false, users: [] },
        addressed: true,
        command: { name: 'help', rawInput: '' },
        time: 1000,
        via: 'platform',
      },
      source: { id: 'team', bot: 'fake:bot', writable: true, store: 'all' },
      bot: {} as ImMessageEvent['bot'],
      reply: async () => ({ status: 'confirmed' }),
      send: async () => ({ status: 'confirmed' }),
      deliver: async () => {},
    }
    const earlyDispatch = ctx.waterfall('im/message', earlyEvent, async () => ({ kind: 'ignored' }))
    releasePrune()

    await expect(sub).rejects.toThrow(/corrupt receipts table/)
    await expect(earlyDispatch).rejects.toThrow(/corrupt receipts table/)
    expect(warn).toHaveBeenCalledWith(
      'Failed to close IM session-commands domain after startup failure: %s',
      expect.stringContaining('close failed'),
    )
    warn.mockRestore()
    await ctx.fiber.dispose()
  })
})
