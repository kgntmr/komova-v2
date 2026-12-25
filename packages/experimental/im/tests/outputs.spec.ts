/** Output renderer registry: begin/update/end lifecycle, eligibility, io attribution and button routing. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@komova/cordis'
import { createThreadChat } from '@komova/cordis-plugin-im-core'
import { createTextMode, mountFakeAdapter } from '@komova/cordis-plugin-im-core/src/testing.ts'
import { SessionId } from '@komova/kmv-session'
import Storage from '@komova/kmv-storage'
import { DomainFacility } from '@komova/kmv-storage-domain'
import { MemoryMediaPool, MemoryStorageBackend } from '../../../storage/storage-domain/tests/helpers/memory-backend.ts'
import {
  ImChatKey, ImMessageKey, ImSourceId,
  type ImActivity, type ImActivityChange, type ImChat, type ImOutputIO, type ImOutputRenderer, type ImTurnOutput,
} from '../src/api.ts'
import { Config, SourceConfig } from '../src/config.ts'
import { ImError } from '../src/error.ts'
import { admitsChat } from '../src/intake.ts'
import { ImOutputRegistry, NO_OUTPUT, type ImOutputDeps } from '../src/outputs.ts'
import { ImSender } from '../src/send.ts'
import { ImStore } from '../src/store.ts'
import {
  activity, BOT, chatOf, click, flush, inbound, inboundDraft, noClick, OutputsKomova, pick, rawReaction, react, record,
  toggle,
} from './support/outputs-komova.ts'

const open: OutputsKomova[] = []

afterEach(async () => {
  for (const komova of open.splice(0)) await komova.close()
})

/** Boot one registry Komova and remember it for teardown. */
function booted(): OutputsKomova {
  const komova = new OutputsKomova()
  open.push(komova)
  return komova
}

/** A renderer that records every call it receives. */
class Probe implements ImOutputRenderer {
  readonly id = 'probe'
  readonly calls: string[] = []
  readonly seen: ImActivity[] = []
  readonly ios: ImOutputIO[] = []
  /** Fail the `end` call. */
  fail = false
  /** Fail the `update` call. */
  failUpdate = false

  begin(activity: ImActivity, io: ImOutputIO): ImTurnOutput {
    this.calls.push(`begin:${activity.turn}`)
    this.seen.push(activity)
    this.ios.push(io)
    return {
      update: (updated: ImActivity, change: ImActivityChange): void => {
        this.calls.push(`update:${change}`)
        this.seen.push(updated)
        if (this.failUpdate) throw new Error('update failed')
      },
      end: async (final: ImActivity): Promise<void> => {
        this.calls.push(`end:${final.status}`)
        this.seen.push(final)
        if (this.fail) throw new Error('end failed')
      },
    }
  }
}

describe('ImOutputRegistry lifecycle', () => {
  it('begins, updates and ends the turn of the session renderer', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)
    const hosted = komova.host({ output: 'probe' })
    const trigger = inbound()

    komova.messages.set(trigger.key, trigger)
    komova.ctx.emit('im/activity', activity(hosted, { trigger }), 'start')
    await flush()
    expect(probe.calls).toEqual(['begin:1'])
    expect(probe.seen[0]?.trigger).toBe(trigger)

    const delta = activity(hosted, { trigger, segments: [{ kind: 'text', text: 'hi' }], updatedAt: 11 })
    komova.ctx.emit('im/activity', delta, 'delta')
    komova.ctx.emit('im/activity', { ...delta, status: 'done', updatedAt: 12 }, 'end')
    await flush()
    expect(probe.calls).toEqual(['begin:1', 'update:delta', 'end:done'])

    // The per-turn io sends into the resolved chat, quoting the turn's trigger, defaulting fitLimit: true, and attributing the session.
    const io = probe.ios[0]!
    expect(io.chat).toBe(hosted.chat)
    await io.send('hello')
    await io.send('override', { fitLimit: false })
    await io.stream({ intervalMs: 100 })
    await io.stream({ intervalMs: 100, fitLimit: false })
    expect(komova.sender.sends).toEqual([
      { chat: hosted.chat, content: 'hello', options: { session: hosted.sessionId, fitLimit: true, quote: trigger.key } },
      { chat: hosted.chat, content: 'override', options: { session: hosted.sessionId, fitLimit: false, quote: trigger.key } },
    ])
    expect(komova.sender.streams).toEqual([
      { chat: hosted.chat, options: { session: hosted.sessionId, fitLimit: true, quote: trigger.key, intervalMs: 100 } },
      { chat: hosted.chat, options: { session: hosted.sessionId, fitLimit: false, quote: trigger.key, intervalMs: 100 } },
    ])
  })

  it('renders a worker thread chat and quotes its parent rootMessage trigger, while omitting unrelated triggers', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)
    const group = chatOf('chat', 'group')
    const threadRef = createThreadChat(group.ref, 'om_root')
    const threadChat: ImChat = {
      key: ImChatKey(BOT.id, threadRef.id),
      bot: BOT.id,
      ref: threadRef,
      parent: group.key,
      rootMessage: ImMessageKey(BOT.id, 'om_root'),
      source: ImSourceId('team'),
    }
    komova.chats.set(group.key, group)
    komova.chats.set(threadChat.key, threadChat)
    const worker = komova.host({
      key: `worker:${threadChat.key}`,
      sessionId: SessionId('im-worker'),
      chat: threadChat.key,
      output: 'probe',
    })
    const rootMsg = inbound(group, 'om_root')
    const otherGroupMsg = inbound(group, 'om_other')
    komova.messages.set(rootMsg.key, rootMsg)
    komova.messages.set(otherGroupMsg.key, otherGroupMsg)

    // Turn triggered by the parent group's root message renders into Thread Chat and quotes `om_root`.
    komova.ctx.emit('im/activity', activity(worker, { turn: 1, trigger: rootMsg }), 'start')
    await flush()
    expect(probe.ios[0]?.chat).toBe(threadChat.key)
    await probe.ios[0]!.send('working on it')
    expect(komova.sender.sends[0]).toEqual({
      chat: threadChat.key,
      content: 'working on it',
      options: { session: worker.sessionId, fitLimit: true, quote: rootMsg.key },
    })

    // Turn triggered by an unrelated message in the parent group renders into Thread Chat WITHOUT quoting it.
    komova.ctx.emit('im/activity', activity(worker, { turn: 2, trigger: otherGroupMsg }), 'start')
    await flush()
    expect(probe.ios[1]?.chat).toBe(threadChat.key)
    await probe.ios[1]!.send('unrelated trigger')
    expect(komova.sender.sends[1]).toEqual({
      chat: threadChat.key,
      content: 'unrelated trigger',
      options: { session: worker.sessionId, fitLimit: true },
    })
  })

  it('omits quote for a trigger-less turn and when the trigger is evicted from history', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)
    const hosted = komova.host({ output: 'probe' })
    komova.ctx.emit('im/activity', activity(hosted), 'start')
    await flush()

    await probe.ios[0]!.send('hi')
    expect(komova.sender.sends[0]?.options).toEqual({ session: hosted.sessionId, fitLimit: true })

    const top = inbound()
    komova.messages.set(top.key, top)
    komova.ctx.emit('im/activity', activity(hosted, { turn: 2, trigger: top }), 'start')
    await flush()
    await probe.ios[1]!.send('hello')
    expect(komova.sender.sends[1]?.options).toEqual({ session: hosted.sessionId, fitLimit: true, quote: top.key })

    // If the trigger is evicted from history before or during the turn, `quote` is omitted rather than failing with access.
    komova.messages.delete(top.key)
    await probe.ios[1]!.send('after-eviction')
    expect(komova.sender.sends[2]?.options).toEqual({ session: hosted.sessionId, fitLimit: true })
  })

  it('renders nothing for `none`, an unknown renderer, no default chat, or a read-only source', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)

    const plain = komova.host({ sessionId: SessionId('im-no-output') })
    const off = komova.host({ sessionId: SessionId('im-off'), key: 'conv:off', output: NO_OUTPUT })
    const unknown = komova.host({ sessionId: SessionId('im-unknown'), key: 'conv:unknown', output: 'missing' })
    const noChat = komova.host({
      sessionId: SessionId('im-no-chat'), key: 'conv:no-chat', output: 'probe', chat: undefined,
    })

    for (const hosted of [plain, off, unknown, noChat]) {
      komova.ctx.emit('im/activity', activity(hosted), 'start')
      komova.ctx.emit('im/activity', activity(hosted, { status: 'done' }), 'end')
    }
    await flush()
    expect(probe.calls).toEqual([])

    // A read-only source causes `resolveChat({ kind: 'output' })` to throw `ImError('access')`, which skips rendering.
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: false, store: 'all' })
    const readOnly = komova.host({ sessionId: SessionId('im-ro'), key: 'conv:ro', output: 'probe' })
    komova.ctx.emit('im/activity', activity(readOnly), 'start')
    komova.ctx.emit('im/activity', activity(readOnly, { status: 'done' }), 'end')
    await flush()
    expect(probe.calls).toEqual([])
  })

  it('survives a renderer that cannot begin or end', async () => {
    const komova = booted()
    const broken: ImOutputRenderer = {
      id: 'broken',
      begin: () => { throw new Error('begin failed') },
    }
    komova.registry.register(broken)
    const failing = komova.host({ output: 'broken' })
    komova.ctx.emit('im/activity', activity(failing), 'start')
    komova.ctx.emit('im/activity', activity(failing, { status: 'done' }), 'end')
    await flush()
    expect(komova.sender.sends).toEqual([])

    const probe = new Probe()
    probe.fail = true
    komova.registry.register(probe)
    const hosted = komova.host({ sessionId: SessionId('im-2'), key: 'conv:2', output: 'probe' })
    komova.ctx.emit('im/activity', activity(hosted), 'start')
    komova.ctx.emit('im/activity', activity(hosted, { status: 'done' }), 'end')
    await flush()
    expect(probe.calls).toEqual(['begin:1', 'end:done'])

    const stringFail: ImOutputRenderer = {
      id: 'string-fail',
      begin: () => ({
        update: () => {},
        // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- non-Error rejection exercises String(error).
        end: () => Promise.reject('raw end failure'),
      }),
    }
    komova.registry.register(stringFail)
    const hostedRaw = komova.host({ sessionId: SessionId('im-3'), key: 'conv:3', output: 'string-fail' })
    komova.ctx.emit('im/activity', activity(hostedRaw), 'start')
    komova.ctx.emit('im/activity', activity(hostedRaw, { status: 'done' }), 'end')
    await flush()
  })

  it('reports a renderer that fails an update and keeps the turn open', async () => {
    const komova = booted()
    const probe = new Probe()
    probe.failUpdate = true
    komova.registry.register(probe)
    const hosted = komova.host({ output: 'probe' })

    komova.ctx.emit('im/activity', activity(hosted), 'start')
    await flush()
    komova.ctx.emit('im/activity', activity(hosted, { updatedAt: 11 }), 'delta')
    await flush()
    expect(probe.calls).toEqual(['begin:1', 'update:delta'])

    // The failure is reported per change: the turn still ends.
    komova.ctx.emit('im/activity', activity(hosted, { status: 'done' }), 'end')
    await flush()
    expect(probe.calls).toEqual(['begin:1', 'update:delta', 'end:done'])
  })

  it('ignores a change of a turn it never started and settles a superseded turn', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)
    const hosted = komova.host({ output: 'probe' })

    komova.ctx.emit('im/activity', activity(hosted, { segments: [{ kind: 'text', text: 'orphan' }] }), 'delta')
    await flush()
    expect(probe.calls).toEqual([])

    komova.ctx.emit('im/activity', activity(hosted), 'start')
    komova.ctx.emit('im/activity', activity(hosted, { turn: 2 }), 'start')
    await flush()
    expect(probe.calls).toEqual(['begin:1', 'end:running', 'begin:2'])
  })

  it('ends every open turn on dispose with disposed: true', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)
    const hosted = komova.host({ output: 'probe' })
    komova.ctx.emit('im/activity', activity(hosted), 'start')
    await flush()

    await komova.registry.dispose()
    expect(probe.calls).toEqual(['begin:1', 'end:running'])
    expect(probe.seen.at(-1)).toMatchObject({ status: 'running', disposed: true })
  })

  it('renders into the chat resolved by im/resolve-chat, and skips turns rejected by access control', async () => {
    const komova = booted()
    const probe = new Probe()
    komova.registry.register(probe)
    const home = chatOf()
    const other = chatOf('other')
    const quiet = chatOf('quiet')
    komova.chats.set(other.key, other)
    komova.chats.set(quiet.key, quiet)
    komova.sources.set('team', { id: 'team', bot: BOT.id, chats: ['chat', 'other'], writable: true, store: 'all' })
    komova.sources.set('quiet-ro', { id: 'quiet-ro', bot: BOT.id, chats: ['quiet'], writable: false, store: 'all' })
    const hosted = komova.host({ output: 'probe', chat: home.key })

    // A plugin (like a dispatcher) can route `kind: 'output'` to the trigger's chat through `im/resolve-chat`.
    komova.ctx.on('im/resolve-chat', async (request, next) => {
      if (request.kind === 'output' && request.trigger !== undefined) return request.trigger.chat
      return next()
    })

    const elsewhere = inbound(other, 'm-other')
    komova.messages.set(elsewhere.key, elsewhere)
    komova.ctx.emit('im/activity', activity(hosted, { trigger: elsewhere }), 'start')
    await flush()
    expect(probe.ios[0]?.chat).toBe(other.key)
    await probe.ios[0]!.send('there')
    expect(komova.sender.sends[0]).toEqual({
      chat: other.key, content: 'there', options: { session: hosted.sessionId, fitLimit: true, quote: elsewhere.key },
    })

    // Post-check rejects a read-only target chat with `ImError('access')`, so nothing renders.
    const readOnly = inbound(quiet, 'm-quiet')
    komova.ctx.emit('im/activity', activity(hosted, { turn: 2, trigger: readOnly }), 'start')
    await flush()
    expect(probe.ios).toHaveLength(1)
    expect(komova.sender.sends).toHaveLength(1)

    // A turn without a trigger falls through to the session's default chat.
    komova.ctx.emit('im/activity', activity(hosted, { turn: 3 }), 'start')
    await flush()
    expect(probe.ios[1]?.chat).toBe(home.key)
    await probe.ios[1]!.send('home')
    expect(komova.sender.sends[1]).toEqual({ chat: home.key, content: 'home', options: { session: hosted.sessionId, fitLimit: true } })

    // Unexpected non-access errors from `im/resolve-chat` are logged and skip rendering without crashing.
    const warn = vi.spyOn(komova.ctx.logger, 'warn').mockImplementation(() => {})
    komova.ctx.on('im/resolve-chat', async () => { throw new Error('resolver exploded') }, { prepend: true })
    komova.ctx.emit('im/activity', activity(hosted, { turn: 4 }), 'start')
    await flush()
    expect(warn.mock.calls.some(([fmt]) => String(fmt).includes('failed to resolve chat'))).toBe(true)
    warn.mockRestore()
  })

  it('registers each renderer id once and unregisters it through the disposer', () => {
    const komova = booted()
    const probe = new Probe()
    const undo = komova.registry.register(probe)
    expect(komova.registry.get('probe')).toBe(probe)
    expect(() => komova.registry.register(probe)).toThrow(ImError)
    expect(() => komova.registry.register(probe)).toThrow(/already registered/)
    expect(() => komova.registry.register({ id: NO_OUTPUT, begin: () => { throw new Error('unused') } }))
      .toThrow(/reserved/)
    expect(() => komova.registry.register({ id: ' ', begin: () => { throw new Error('unused') } })).toThrow(/reserved/)

    undo()
    expect(komova.registry.get('probe')).toBeUndefined()
    undo()
    expect(komova.registry.get('probe')).toBeUndefined()
  })
})

describe('ImOutputRegistry buttons', () => {
  it('re-emits an admitted click with its message and session attribution', async () => {
    const komova = booted()
    const hosted = komova.host({ output: 'probe' })
    const message = inbound()
    komova.messages.set(message.key, message)
    komova.sender.owners.set(message.key, hosted.sessionId)

    // The registry subscribes `interaction/button` itself.
    komova.ctx.emit('interaction/button', click('kmv:more', { message: 'm1', data: 'payload', values: { field: 'v' } }))
    await flush()
    expect(komova.buttons).toHaveLength(1)
    expect(komova.buttons[0]).toMatchObject({
      id: 'kmv:more',
      data: 'payload',
      values: { field: 'v' },
      chat: chatOf(),
      user: { id: 'user-1' },
      bot: BOT,
      message,
      session: hosted.sessionId,
      time: 1000,
    })
  })

  it('catches and logs a thrown listener failure from interaction/button and interaction/select', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    const warn = vi.spyOn(komova.ctx.logger, 'warn').mockImplementation(() => {})
    komova.ctx.on('im/button', () => { throw new Error('button listener boom') })
    komova.ctx.on('im/select', () => { throw new Error('select listener boom') })

    komova.ctx.emit('interaction/button', click('kmv:plain'))
    komova.ctx.emit('interaction/select', pick('sel-size', ['l']))
    await flush()
    expect(warn.mock.calls.some(([fmt]) => String(fmt).includes('IM button click was not handled'))).toBe(true)
    expect(warn.mock.calls.some(([fmt]) => String(fmt).includes('IM %s was not handled'))).toBe(true)
    warn.mockRestore()
  })

  it('ignores a click from a sender the admitting source does not allow', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['another-user'] })

    komova.registry.button(click('kmv:plain'))
    expect(komova.buttons).toEqual([])

    // The sender the rule admits reaches the host again.
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['user-1'] })
    komova.registry.button(click('kmv:plain'))
    expect(komova.buttons).toHaveLength(1)
  })

  it('refuses an interaction whose admitting source was removed', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    // The chat record outlives the rule in `im_messages`; the click must not fall through to "no allowlist".
    komova.sources.delete('team')

    komova.registry.button(click('kmv:plain'))
    expect(komova.buttons).toEqual([])
  })

  it('refuses an interaction of a chat the rule no longer lists', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    // The rule survives while its `chats` list names another chat, which is how an operator narrows one source. The
    // record stays in `im_messages`, but the old chat's members must not keep pressing the session's controls.
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', chats: ['elsewhere'] })

    komova.registry.button(click('kmv:plain'))
    expect(komova.buttons).toEqual([])

    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', chats: [chatOf().ref.id] })
    komova.registry.button(click('kmv:plain'))
    expect(komova.buttons).toHaveLength(1)
  })

  it('keeps a click without a stored message unattributed and ignores foreign chats', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })

    komova.registry.button(click('kmv:plain'))
    expect(komova.buttons).toHaveLength(1)
    expect(komova.buttons[0]?.message).toBeUndefined()
    expect(komova.buttons[0]?.session).toBeUndefined()
    expect(komova.buttons[0]?.data).toBeUndefined()

    // A click in a chat this host does not know is invisible.
    komova.registry.button(click('kmv:plain', { chat: 'elsewhere' }))
    expect(komova.buttons).toHaveLength(1)
    // An envelope without a button is not a click.
    komova.registry.button(noClick())
    expect(komova.buttons).toHaveLength(1)
  })

  it('attributes a click on an unstored live or resumed stream message only inside its own chat', async () => {
    const komova = booted()
    const hosted = komova.host({ output: 'probe' })
    const key = ImMessageKey(BOT.id, 'm-resumed')
    // Not in `im_messages` (e.g. host crashed after `onOpen` before `close()`), but attributed to `chat` by `ImSender`.
    komova.sender.owners.set(key, hosted.sessionId)
    komova.sender.ownerChats.set(key, chatOf().key)

    komova.registry.button(click('kmv:stop', { message: 'm-resumed' }))
    expect(komova.buttons).toHaveLength(1)
    expect(komova.buttons[0]?.message).toBeUndefined()
    expect(komova.buttons[0]?.session).toBe(hosted.sessionId)

    // An unstored live/resumed stream message in a child Thread Chat clicked via parent open_chat_id resolves to the
    // exact Thread Chat and owning session.
    const group = chatOf('chat', 'group')
    const threadRef = createThreadChat(group.ref, 'om_live_root')
    const threadChat: ImChat = {
      key: ImChatKey(BOT.id, threadRef.id),
      bot: BOT.id,
      ref: threadRef,
      parent: group.key,
      rootMessage: ImMessageKey(BOT.id, 'om_live_root'),
      source: ImSourceId('team'),
    }
    komova.chats.set(threadChat.key, threadChat)
    const threadKey = ImMessageKey(BOT.id, 'm-live-thread')
    komova.sender.owners.set(threadKey, hosted.sessionId)
    komova.sender.ownerChats.set(threadKey, threadChat.key)
    komova.registry.button(click('kmv:stop', { message: 'm-live-thread', chat: group.ref.id }))
    expect(komova.buttons).toHaveLength(2)
    expect(komova.buttons[1]?.chat.key).toBe(threadChat.key)
    expect(komova.buttons[1]?.message).toBeUndefined()
    expect(komova.buttons[1]?.session).toBe(hosted.sessionId)

    // The same message id attributed to another admitted chat or an unknown chat does not cross-attribute.
    const otherChat = chatOf('other')
    komova.chats.set(otherChat.key, otherChat)
    const otherKey = ImMessageKey(BOT.id, 'm-other-chat')
    komova.sender.owners.set(otherKey, hosted.sessionId)
    komova.sender.ownerChats.set(otherKey, otherChat.key)
    komova.registry.button(click('kmv:stop', { message: 'm-other-chat' }))
    expect(komova.buttons).toHaveLength(3)
    expect(komova.buttons[2]?.session).toBeUndefined()

    const unknownChatKey = ImMessageKey(BOT.id, 'm-unknown-chat')
    komova.sender.owners.set(unknownChatKey, hosted.sessionId)
    komova.sender.ownerChats.set(unknownChatKey, ImChatKey(BOT.id, 'missing'))
    komova.registry.button(click('kmv:stop', { message: 'm-unknown-chat' }))
    expect(komova.buttons).toHaveLength(4)
    expect(komova.buttons[3]?.session).toBeUndefined()

    // An unstored message id with no sender attribution resolves to the interaction chat without a session owner.
    komova.registry.button(click('kmv:stop', { message: 'm-unattributed' }))
    expect(komova.buttons).toHaveLength(5)
    expect(komova.buttons[4]?.message).toBeUndefined()
    expect(komova.buttons[4]?.session).toBeUndefined()
  })

  it('ignores a stored message belonging to another chat when attributing an interaction', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    const foreign = komova.host({ key: 'foreign', output: 'probe', chat: ImChatKey('fake:bot', 'elsewhere') })
    const foreignMsg = inbound(chatOf('elsewhere'), 'm-foreign')
    // Simulate an alias collision where history.get(aliasKey) returns a message from another chat.
    komova.messages.set(ImMessageKey('fake:bot', 'REFIDX_shared'), foreignMsg)
    komova.sender.owners.set(foreignMsg.key, foreign.sessionId)

    komova.registry.button(click('kmv:plain', { message: 'REFIDX_shared' }))
    expect(komova.buttons).toHaveLength(1)
    expect(komova.buttons[0]?.message).toBeUndefined()
    expect(komova.buttons[0]?.session).toBeUndefined()
  })

  it('resolves exact Thread Chat from stored message on card callbacks carrying only parent open_chat_id', async () => {
    const komova = booted()
    const group = chatOf('chat', 'group')
    const threadRef = createThreadChat(group.ref, 'om_root')
    const threadChat: ImChat = {
      key: ImChatKey(BOT.id, threadRef.id),
      bot: BOT.id,
      ref: threadRef,
      parent: group.key,
      rootMessage: ImMessageKey(BOT.id, 'om_root'),
      source: ImSourceId('old-team'),
    }
    komova.chats.set(group.key, group)
    komova.chats.set(threadChat.key, threadChat)
    // Simulate source ID migration: `old-team` is gone, replaced by `im-connector:bot-1` admitting parent chat `chat`.
    komova.sources.delete('team')
    komova.sources.set('im-connector:bot-1', {
      id: 'im-connector:bot-1', bot: BOT.id, chats: ['chat'], users: ['user-1'], writable: true, store: 'all',
    })
    const worker = komova.host({
      key: `worker:${threadChat.key}`,
      sessionId: SessionId('im-worker'),
      chat: threadChat.key,
      output: 'probe',
    })
    const cardMsg = inbound(threadChat, 'om_card')
    komova.messages.set(cardMsg.key, cardMsg)
    komova.sender.owners.set(cardMsg.key, worker.sessionId)

    // Lark `card.action.trigger` reports only the parent `open_chat_id` (`chat`), not the synthetic thread id.
    komova.registry.button(click('kmv:approve', { message: 'om_card', chat: 'chat' }))
    expect(komova.buttons).toHaveLength(1)
    expect(komova.buttons[0]).toMatchObject({
      id: 'kmv:approve',
      chat: threadChat,
      message: cardMsg,
      session: worker.sessionId,
    })

    // Select, check, and reaction also resolve the exact Thread Chat and survive source ID migration.
    komova.registry.select(pick('sel-1', ['a'], { message: 'om_card', chat: 'chat' }))
    expect(komova.selects[0]).toMatchObject({ chat: threadChat, message: cardMsg, session: worker.sessionId })

    komova.registry.check(toggle('chk-1', true, { message: 'om_card', chat: 'chat' }))
    expect(komova.checks[0]).toMatchObject({ chat: threadChat, message: cardMsg, session: worker.sessionId })

    komova.registry.reaction(react('om_card', 'THUMBSUP', { chat: 'chat' }), 'added')
    expect(komova.reactions[0]).toMatchObject({ chat: threadChat, message: cardMsg, session: worker.sessionId })
  })
})

describe('ImOutputRegistry selects', () => {
  it('re-emits a pick of an admitted chat with its message and session attribution', async () => {
    const komova = booted()
    const hosted = komova.host({ output: 'probe' })
    const message = inbound()
    komova.messages.set(message.key, message)
    komova.sender.owners.set(message.key, hosted.sessionId)

    // The registry subscribes `interaction/select` itself.
    komova.ctx.emit('interaction/select', pick('sel-size', ['l'], { message: 'm1', data: 'step-2' }))
    await flush()
    expect(komova.selects).toHaveLength(1)
    expect(komova.selects[0]).toMatchObject({
      id: 'sel-size',
      values: ['l'],
      data: 'step-2',
      chat: chatOf(),
      user: { id: 'user-1' },
      bot: BOT,
      message,
      session: hosted.sessionId,
      time: 1000,
    })
    expect(komova.buttons).toEqual([])
  })

  it('ignores a pick from a sender the admitting source does not allow, and one in a foreign chat', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['another-user'] })
    komova.registry.select(pick('sel-size', ['l']))
    expect(komova.selects).toEqual([])

    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['user-1'] })
    komova.registry.select(pick('sel-size', ['l'], { chat: 'elsewhere' }))
    expect(komova.selects).toEqual([])

    // An envelope without a select is not a pick.
    komova.ctx.emit('interaction/select', noClick())
    await flush()
    expect(komova.selects).toEqual([])

    komova.registry.select(pick('sel-size', ['l']))
    expect(komova.selects).toHaveLength(1)
  })
})

describe('ImOutputRegistry checks', () => {
  it('re-emits a toggle of an admitted chat with its state, message and session attribution', async () => {
    const komova = booted()
    const hosted = komova.host({ output: 'probe' })
    const message = inbound()
    komova.messages.set(message.key, message)
    komova.sender.owners.set(message.key, hosted.sessionId)

    // The registry subscribes `interaction/check` itself.
    komova.ctx.emit('interaction/check', toggle('chk-agree', true, { message: 'm1', data: 'row-3' }))
    await flush()
    expect(komova.checks).toHaveLength(1)
    expect(komova.checks[0]).toMatchObject({
      id: 'chk-agree',
      checked: true,
      data: 'row-3',
      chat: chatOf(),
      user: { id: 'user-1' },
      bot: BOT,
      message,
      session: hosted.sessionId,
      time: 1000,
    })
    expect(komova.buttons).toEqual([])
    expect(komova.selects).toEqual([])

    komova.registry.check(toggle('chk-agree', false))
    expect(komova.checks[1]?.checked).toBe(false)
    expect(komova.checks[1]?.message).toBeUndefined()
  })

  it('ignores a toggle from a user the source does not allow, and one in a foreign chat', async () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['another-user'] })
    komova.registry.check(toggle('chk-agree', true))
    expect(komova.checks).toEqual([])

    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['user-1'] })
    komova.registry.check(toggle('chk-agree', true, { chat: 'elsewhere' }))
    expect(komova.checks).toEqual([])
    // An envelope without a checkbox is not a toggle.
    komova.registry.check(noClick())
    expect(komova.checks).toEqual([])
  })
})

describe('ImOutputRegistry reactions', () => {
  it('re-emits reactions on stored messages without chat_id, carrying session attribution and deduplicating event ids', async () => {
    const komova = booted()
    const hosted = komova.host({ output: 'probe' })
    const message = { ...inbound(), sender: { id: 'bot-user', self: true } }
    komova.messages.set(message.key, message)
    komova.sender.owners.set(message.key, hosted.sessionId)

    komova.ctx.emit('reaction-added', react('m1', 'THUMBSUP', { id: 'ev-1' }))
    // Duplicate platform redelivery with the same event id is ignored.
    komova.ctx.emit('reaction-added', react('m1', 'THUMBSUP', { id: 'ev-1' }))
    komova.ctx.emit('reaction-removed', react('m1', 'THUMBSUP', { id: 'ev-2', time: 1500 }))
    await flush()

    expect(komova.reactions).toHaveLength(2)
    expect(komova.reactions[0]).toMatchObject({
      action: 'added',
      emoji: 'THUMBSUP',
      chat: chatOf(),
      user: { id: 'user-1' },
      bot: BOT,
      message,
      session: hosted.sessionId,
      time: 1000,
      id: 'ev-1',
    })
    expect(komova.reactions[1]).toMatchObject({
      action: 'removed',
      emoji: 'THUMBSUP',
      time: 1500,
      id: 'ev-2',
    })
  })

  it('ignores self-reactions, unknown messages, chat mismatches, and disallowed users', () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    const message = { ...inbound(), sender: { id: 'bot-user', self: true } }
    komova.messages.set(message.key, message)

    // Bot's own working reaction is ignored.
    komova.registry.reaction(react('m1', 'Typing', { user: { id: 'bot-user', isBot: true } }), 'added')
    // Unknown message id is ignored.
    komova.registry.reaction(react('m-missing', 'THUMBSUP'), 'added')
    // Chat mismatch is ignored.
    komova.registry.reaction(react('m1', 'THUMBSUP', { chat: 'other' }), 'added')
    // User outside source allowlist is ignored.
    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', users: ['another-user'] })
    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')

    expect(komova.reactions).toEqual([])
  })

  it('ignores a reaction without a payload, an emoji, or an identified user', () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    komova.messages.set(inbound().key, inbound())

    komova.registry.reaction(rawReaction(undefined), 'added')
    komova.registry.reaction(rawReaction({ message: { id: 'm1' }, emoji: '', user: { id: 'user-1' } }), 'added')
    komova.registry.reaction(rawReaction({ message: { id: 'm1' }, emoji: 'THUMBSUP' }), 'added')
    komova.registry.reaction(rawReaction({ message: { id: 'm1' }, emoji: 'THUMBSUP', user: { id: '' } }), 'added')

    expect(komova.reactions).toEqual([])
    // The same message and user with an emoji is surfaced, so the refusals above are the payload's.
    komova.registry.reaction(rawReaction({ message: { id: 'm1' }, emoji: 'THUMBSUP', user: { id: 'user-1' } }), 'added')
    expect(komova.reactions).toHaveLength(1)
  })

  it('ignores a reaction whose chat is unknown, whose rule was removed, or whose rule no longer lists the chat', () => {
    const komova = booted()
    komova.messages.set(inbound().key, inbound())
    // The stored message's chat is not admitted by this host.
    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')

    komova.host({ output: 'probe' })
    komova.sources.delete('team')
    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')

    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all', chats: ['elsewhere'] })
    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')
    expect(komova.reactions).toEqual([])

    komova.sources.set('team', { id: 'team', bot: BOT.id, writable: true, store: 'all' })
    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')
    expect(komova.reactions).toHaveLength(1)
  })

  it('leaves a reaction without an event id or a producing session unattributed and undeduplicated', () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    komova.messages.set(inbound().key, inbound())

    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')
    komova.registry.reaction(react('m1', 'THUMBSUP'), 'added')

    expect(komova.reactions).toHaveLength(2)
    expect(komova.reactions[0]).not.toHaveProperty('session')
    expect(komova.reactions[0]).not.toHaveProperty('id')
  })

  it('forgets the oldest event id once 1000 are remembered', () => {
    const komova = booted()
    komova.host({ output: 'probe' })
    komova.messages.set(inbound().key, inbound())

    for (let index = 0; index <= 1000; index++) komova.registry.reaction(react('m1', 'THUMBSUP', { id: `ev-${index}` }), 'added')
    expect(komova.reactions).toHaveLength(1001)
    // `ev-0` was evicted by `ev-1000`, so its redelivery surfaces again; `ev-1000` is still remembered.
    komova.registry.reaction(react('m1', 'THUMBSUP', { id: 'ev-0' }), 'added')
    komova.registry.reaction(react('m1', 'THUMBSUP', { id: 'ev-1000' }), 'added')
    expect(komova.reactions).toHaveLength(1002)
  })
})

describe('ImOutputRegistry referrers', () => {
  const REFERRER = { msg_id: 'ROBOT.1.abc', event_id: 'evt-1', receivedAt: 1000, chatType: 'group', chatId: 'chat' }
  const worlds: { ctx: Context; store: ImStore; sender: ImSender }[] = []

  afterEach(async () => {
    for (const world of worlds.splice(0)) {
      await world.sender.dispose()
      await world.store.dispose()
      await world.ctx.fiber.dispose()
    }
  })

  it('answers the turn trigger with the referrer the adapter put on it', async () => {
    // A real funnel under the registry: the trigger quote must reach the adapter as `Target.referrer` (QQ passive).
    const { ctx, bot } = await mountFakeAdapter({ modes: { text: createTextMode() }, selfId: 'bot-user' })
    await ctx.plugin(Storage)
    ctx.storage.backend.register('memory', new MemoryStorageBackend(new MemoryMediaPool()))
    const facility = new DomainFacility(ctx, { backend: 'memory', routes: {} })
    ctx.storage.mount('domain', facility)
    ctx.provide('storageDomain', facility)
    const config = Config({})
    const store = new ImStore(ctx, config)
    await store.start()
    const chat = chatOf()
    await store.touchChat(chat)
    const hosted = record({ output: 'probe' })
    const rule = SourceConfig({ id: chat.source, bot: chat.bot, writable: true })
    const sender = new ImSender(ctx, config, {
      store,
      admittingSource: (botId, ref) => (admitsChat(rule, botId, ref) ? rule : undefined),
    })
    await sender.start()
    worlds.push({ ctx, store, sender })
    const registry = new ImOutputRegistry(ctx, {
      im: {
        chat: (key: ImChatKey) => (key === chat.key ? chat : undefined),
        sources: { list: () => [rule] },
        history: store,
        resolveChat: async () => chat,
      } satisfies ImOutputDeps['im'],
      sender,
    })
    registry.start()
    const probe = new Probe()
    registry.register(probe)

    const trigger = await store.put(inboundDraft(REFERRER), 'none')
    ctx.emit('im/activity', activity(hosted, { trigger }), 'start')
    await flush()
    await probe.ios[0]!.send('answer')
    expect(bot.operations.at(-1)?.target?.referrer).toEqual(REFERRER)
    await registry.dispose()
  })

  it('logs no missing-renderer warning when output is none', async () => {
    const komova = booted()
    const warn = vi.spyOn(komova.ctx.logger, 'warn')
    const hosted = komova.host({ output: 'none' })
    komova.ctx.emit('im/activity', activity(hosted), 'start')
    komova.ctx.emit('im/activity', activity(hosted), 'end')
    await flush()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
