import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CordisDynamicPackageId, CordisDynamicPluginId } from '../src/types.ts'
import { missingServices } from '../src/lifecycle.ts'
import {
  AGENT_A, call, CONSUMER_CODE, CONTENT_OUTPUT_CODE, dummyTool, LISTENER_CODE, mount,
  PROVIDER_CODE, REVERSE_TOOL_CODE, setup, text,
  running,
} from './helpers.ts'

/**
 * Cross-package composition through ordinary cordis provide/inject semantics:
 * one package's host half provides a service, another injects it, and definition
 * ids stay the lifecycle handles across stop and run again. Every assertion is
 * against the WORLD — the registry, the service store, real tool dispatch — not
 * a rendered summary (that is the tool package's job).
 */

afterEach(() => {
  vi.restoreAllMocks()
})

function latestPackage(komova: Awaited<ReturnType<typeof setup>>, pluginId: CordisDynamicPluginId): CordisDynamicPackageId {
  const row = komova.runner.inventory().find(candidate => candidate.pluginId === pluginId)
  const packageId = row?.packages.at(-1)?.packageId
  if (packageId === undefined) throw new Error(`missing package for ${pluginId}`)
  return packageId
}

describe('cross-package provide/inject', () => {
  it('provider first: the consumer activates immediately and its tool reaches the provided service', async () => {
    const komova = await setup()
    await mount(komova, PROVIDER_CODE)
    await mount(komova, CONSUMER_CODE)

    // The vm-realm service value is callable across packages, and the result
    // normalizes into the host realm like any dynamic tool result.
    const greeted = await call(komova.ctx, 'greet', { name: 'komova' })
    expect(greeted.isError).toBe(false)
    expect(text(greeted)).toBe('hi komova')
  })

  it('consumer first: runs but stays parked on the missing service, then activates when the provider runs', async () => {
    const komova = await setup()
    const consumer = await mount(komova, CONSUMER_CODE)

    // A settled-but-pending host half is a successful run in legal cordis
    // semantics; the fiber names what it waits for.
    const [row] = komova.runner.snapshot(AGENT_A)
    expect(row?.activeRun?.fiber).toBeDefined()
    expect(missingServices(komova.ctx, row?.activeRun?.fiber as never)).toEqual(['greeter'])
    expect(komova.ctx.tools.get('greet')).toBeUndefined()
    expect(running(komova.runner, AGENT_A)).toEqual([{ id: consumer, running: true }])

    await mount(komova, PROVIDER_CODE)
    expect(komova.ctx.tools.get('greet')).toBeDefined()
    expect(text(await call(komova.ctx, 'greet', { name: 'late' }))).toBe('hi late')
  })

  it('stopping the provider sends the consumer back to pending and unwinds its registrations', async () => {
    const komova = await setup()
    const provider = await mount(komova, PROVIDER_CODE)
    await mount(komova, CONSUMER_CODE)
    expect(komova.ctx.tools.get('greet')).toBeDefined()

    await expect(komova.runner.stop(AGENT_A, provider)).resolves.toEqual({ ok: true })

    expect(komova.ctx.tools.get('greet')).toBeUndefined()
    expect(komova.ctx.get('greeter')).toBeUndefined()
  })

  it('running the provider again re-runs the consumer through a fresh guard (tool back)', async () => {
    const komova = await setup()
    const provider = await mount(komova, PROVIDER_CODE)
    await mount(komova, CONSUMER_CODE)
    await komova.runner.stop(AGENT_A, provider)
    expect(komova.ctx.tools.get('greet')).toBeUndefined()

    // The same definition, a new dispatch: the consumer's apply re-runs through
    // a new façade rather than needing its own re-definition.
    await expect(komova.runner.run(
      AGENT_A, provider, latestPackage(komova, provider), 'run',
    )).resolves.toMatchObject({ ok: true })
    expect(komova.ctx.tools.get('greet')).toBeDefined()
    expect(text(await call(komova.ctx, 'greet', { name: 'again' }))).toBe('hi again')
  })

  it('a duplicate provide fails loud and leaves the second package not running', async () => {
    const komova = await setup()
    await mount(komova, PROVIDER_CODE)

    await expect(mount(komova, PROVIDER_CODE)).rejects.toThrow('has been registered')

    const rows = komova.runner.snapshot(AGENT_A)
    expect(rows.map(row => row.activeRun !== undefined)).toEqual([true, false])
    // The service still belongs to the first package's fiber.
    expect(komova.ctx.get('greeter')).toBeDefined()
  })

  it('a primitive (or null) provided value passes through the façade unwrapped, on both read paths', async () => {
    const komova = await setup()
    await mount(komova, `
      return {
        name: 'answer-provider',
        apply(ctx) {
          ctx.provide('answer', 42)
          ctx.provide('nothing', null)
        },
      }
    `)
    await mount(komova, `
      return {
        name: 'answer-consumer',
        inject: ['answer', 'nothing', 'tools'],
        apply(ctx) {
          komova.registerTool(ctx, komova.defineTool({
            name: 'answer',
            description: 'Read the provided primitive services.',
            parameters: {},
            ${CONTENT_OUTPUT_CODE}
            async execute() {
              return [{ type: 'text', text: ctx.answer + '/' + ctx.get('answer') + '/' + ctx.nothing }]
            },
          }))
        },
      }
    `)

    expect(text(await call(komova.ctx, 'answer', {}))).toBe('42/42/null')
  })

  it('stopping the consumer leaves the provider and its service intact', async () => {
    const komova = await setup()
    await mount(komova, PROVIDER_CODE)
    const consumer = await mount(komova, CONSUMER_CODE)

    await komova.runner.stop(AGENT_A, consumer)

    expect(komova.ctx.tools.get('greet')).toBeUndefined()
    expect(komova.ctx.get('greeter')).toBeDefined()
  })
})

describe('stop reaches quiescence', () => {
  it('the host half\'s listeners have stopped by the time stop returns', async () => {
    const komova = await setup()
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const id = await mount(komova, LISTENER_CODE)

    komova.ctx.tools.register(dummyTool('trigger_before'))
    expect(log).toHaveBeenCalledTimes(1)

    await expect(komova.runner.stop(AGENT_A, id)).resolves.toEqual({ ok: true })

    // Immediately after the awaited stop, the listener must be gone — no grace
    // period, no eventual consistency.
    komova.ctx.tools.register(dummyTool('trigger_after'))
    expect(log).toHaveBeenCalledTimes(1)
  })

  it('unregisters a self-made tool on stop, and registers it again on the next run', async () => {
    const komova = await setup()
    const id = await mount(komova, REVERSE_TOOL_CODE)
    expect(komova.ctx.tools.get('reverse_text')).toBeDefined()

    await komova.runner.stop(AGENT_A, id)
    expect(komova.ctx.tools.get('reverse_text')).toBeUndefined()

    await komova.runner.run(AGENT_A, id, latestPackage(komova, id), 'run')
    expect(komova.ctx.tools.get('reverse_text')).toBeDefined()
  })

  it('names the replace recipe when a run collides with a live registration', async () => {
    const komova = await setup()
    await mount(komova, REVERSE_TOOL_CODE)

    // A second package registering the same tool name collides; the teaching
    // error points at the stop-then-run recipe rather than a bare conflict.
    await expect(mount(komova, REVERSE_TOOL_CODE)).rejects.toThrow('first stop that package through its runner or the Cordis panel')
  })
})
