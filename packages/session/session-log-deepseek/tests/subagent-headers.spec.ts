import { afterEach, expect, it } from 'vitest'
import { Context, LoggerLevel } from '@komova/cordis'
import { type SessionId } from '@komova/kmv-session'
import SessionStore from '@komova/kmv-session-store'
import { createLiveSession, MemorySessionDataService } from '@komova/kmv-agent-loop-testkit'
import DeepSeekLlmApiExtensionRegistry from '@komova/kmv-deepseek-llm-api-extensions'
import { brandString } from '@komova/kmv-brand'
import * as SessionLogDeepSeek from '../src/index.ts'

const contexts: Context[] = []

afterEach(async () => {
  await Promise.all(contexts.splice(0).map(ctx => ctx.fiber.dispose()))
})

async function komova(enabled = true, subagentHeaders = true): Promise<Context> {
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(SessionStore)
  await ctx.plugin(MemorySessionDataService)
  await ctx.plugin(DeepSeekLlmApiExtensionRegistry)
  await ctx.plugin(SessionLogDeepSeek, { enabled, subagentHeaders })
  return ctx
}

it('marks only subagent Sessions, even when other Sessions record a parent', async () => {
  const ctx = await komova()
  const parent = await createLiveSession(ctx, { id: brandString<SessionId>('subagent-headers-parent') })
  const fork = await createLiveSession(ctx, { id: brandString<SessionId>('subagent-headers-fork'), meta: { parentSession: parent.id } })
  const side = await createLiveSession(ctx, { id: brandString<SessionId>('subagent-headers-side'), meta: { origin: 'side', parentSession: parent.id } })
  for (const sessionId of [parent.id, fork.id, side.id, 'unloaded']) {
    expect(ctx.deepseekLlmApiExtensions.headers({ sessionId })).toEqual({})
  }
  expect(ctx.deepseekLlmApiExtensions.headers({})).toEqual({})
})

it.each([true, false])('sends a recorded direct parent that need not be live when log upload enabled is %s', async (enabled) => {
  const ctx = await komova(enabled)
  const child = await createLiveSession(ctx, {
    id: brandString<SessionId>('subagent-headers-offline-parent'),
    meta: { origin: 'subagent', parentSession: brandString<SessionId>('offline parent') },
  })
  expect(ctx.deepseekLlmApiExtensions.headers({ sessionId: child.id, purpose: 'compaction' })).toEqual({
    'x-deepseek-harness-session-type': 'subagent',
    'x-deepseek-harness-subagent-parent-session-id': 'offline parent',
  })
})

it('sends no subagent headers unless they are switched on', async () => {
  const ctx = await komova(true, false)
  const child = await createLiveSession(ctx, {
    id: brandString<SessionId>('subagent-headers-off'),
    meta: { origin: 'subagent', parentSession: brandString<SessionId>('parent') },
  })
  expect(ctx.deepseekLlmApiExtensions.headers({ sessionId: child.id })).toEqual({})
})

it('keeps the subagent marker when its parent id is absent or cannot be sent verbatim', async () => {
  const ctx = await komova()
  const warnings: unknown[][] = []
  ctx.logger.exporter({ levels: { default: LoggerLevel.WARN }, export: (message) => { if (message.type === 'warn') warnings.push(message.args) } })
  for (const [index, parent] of ([undefined, '', ' leading', 'trailing\t', 'a\r\nb', '父'] as const).entries()) {
    const child = await createLiveSession(ctx, {
      id: brandString<SessionId>(`subagent-headers-parent-${String(index)}`),
      meta: { origin: 'subagent', ...parent === undefined ? {} : { parentSession: brandString<SessionId>(parent) } },
    })
    expect(ctx.deepseekLlmApiExtensions.headers({ sessionId: child.id })).toEqual({ 'x-deepseek-harness-session-type': 'subagent' })
  }
  expect(warnings).toEqual([[
    'deepseek-llm-api-extensions: omitting header "x-deepseek-harness-subagent-parent-session-id" from this request'
    + ' because its value cannot be sent verbatim as an HTTP field value',
  ]])
})
