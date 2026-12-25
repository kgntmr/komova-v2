import { executeToolFixture } from '@komova/kmv-tool-testkit'
import { fileURLToPath } from 'node:url'
import { agentEvents, type Agent } from '@komova/kmv-agent'
import { brandString } from '@komova/kmv-brand'
import type { ToolCallId } from '@komova/kmv-llm'
import { boot, loadOverlayPatches } from '@komova/kmv-app-boot'
import type { SessionId } from '@komova/kmv-session'
import type {} from '@komova/kmv-skill'
import type {} from '@komova/kmv-tools'
import { createLiveSession, unsupportedModel, unsupportedInbox } from '@komova/kmv-agent-loop-testkit'

const overlayPath = process.argv[2]
if (overlayPath === undefined) throw new Error('kmv-badge snapshot requires an overlay path')
const rootConfigPath = fileURLToPath(new URL('../../../../../packages/bundle/base/tests/fixtures/root.cordis.yml', import.meta.url))
const basePatchPath = fileURLToPath(new URL('../../../../../packages/bundle/base/cordis.patch.yml', import.meta.url))
// The fixture owns the optional provider; the base bundle has no dependency on it.
const overlays = loadOverlayPatches('kmv-badge-snapshot', overlayPath).map(patch => patch.insert === undefined ? patch : {
  ...patch,
  insert: patch.insert.map(row => row.name === '@komova/kmv-skill-badge'
    ? { ...row, name: import.meta.resolve('@komova/kmv-skill-badge') }
    : row),
})
const ctx = await boot('kmv-badge-snapshot', rootConfigPath, [
  ...loadOverlayPatches('kmv-badge-snapshot', basePatchPath),
  ...overlays,
])

try {
  const agentId = brandString<SessionId>('kmv-badge-snapshot')
  const session = await createLiveSession(ctx, { id: agentId, meta: { cwd: process.cwd() } })
  const agent: Agent = {
    ctx,
    id: agentId,
    options: {},
    session,
    model: unsupportedModel(),
    inbox: unsupportedInbox(),
    status: 'idle',
    send: () => {},
    followup: () => {},
    wake: () => {},
    steer: () => {},
    inject: () => { throw new Error('kmv-badge snapshot must receive the catalog at the step boundary') },
    cancel: () => {},
    runMaintenance: job => job(new AbortController().signal),
    whenIdle: () => Promise.resolve(),
  }
  const decision = await agentEvents(ctx, agent).waterfall(
    'agent/pre-step',
    { modelSelection: { provider: 'mock', model: 'mock' }, messages: [], turn: 1, step: 1, signal: new AbortController().signal },
    () => Promise.resolve({ kind: 'enter' as const, messages: [] }),
  )
  const catalog = decision.kind === 'enter'
    ? decision.messages.find(message => message.role === 'user'
      && message.source.kind === 'skill-catalog')?.content
    : undefined
  const summary = (await ctx.skills.list()).find(skill => skill.name === 'kmv-badge')
  const result = await executeToolFixture(ctx, {
    callId: brandString<ToolCallId>('kmv-badge-snapshot'),
    name: 'skill',
    arguments: { name: 'kmv-badge' },
    signal: new AbortController().signal,
  })
  process.stdout.write(`${JSON.stringify({ catalog: catalog ?? null, summary: summary ?? null, result })}\n`)
} finally {
  await ctx.fiber.dispose()
}
