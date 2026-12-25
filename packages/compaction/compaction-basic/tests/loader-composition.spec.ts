import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@komova/cordis'
import Loader from '@komova/cordis-plugin-loader'
import Include from '@komova/cordis-plugin-include'
import LlmRuntime from '@komova/kmv-llm'
import SessionStore from '@komova/kmv-session-store'
import PersistedSessionDataService from '@komova/kmv-session-data-persisted'
import SessionProjectionRegistry from '@komova/kmv-session-projection'
import TokenMeter from '@komova/kmv-token-meter'
import BasicCompactionEngine from '@komova/kmv-compaction-basic'
import ToolResultPruner from '@komova/kmv-compaction-tool-result-pruner'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

async function loadYaml(lines: readonly string[]): Promise<Context> {
  root = await mkdtemp(join(tmpdir(), 'kmv-token-meter-loader-'))
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [...lines, ''].join('\n'))

  context = new Context()
  context.baseUrl = pathToFileURL(root).href + '/'
  await context.plugin(Loader)
  context.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@komova/kmv-llm', LlmRuntime],
    ['@komova/kmv-session-store', SessionStore],
    ['@komova/kmv-session-data-persisted', PersistedSessionDataService],
    ['@komova/kmv-session-projection', SessionProjectionRegistry],
    ['@komova/kmv-token-meter', TokenMeter],
    ['@komova/kmv-compaction-tool-result-pruner', ToolResultPruner],
    ['@komova/kmv-compaction-basic', BasicCompactionEngine],
  ])
  context.loader.internal = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
      return modules.get(specifier)
    },
  } as unknown as NonNullable<typeof context.loader.internal>
  await context.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await context.loader.await()
  return context
}

describe('real Loader composition', () => {
  it('loads the shipped token-meter, pruning, and compaction-basic YAML order', async () => {
    const loaded = await loadYaml([
      "- name: '@komova/kmv-llm'",
      "- name: '@komova/kmv-session-store'",
      "- name: '@komova/kmv-session-data-persisted'",
      "- name: '@komova/kmv-session-projection'",
      "- name: '@komova/kmv-token-meter'",
      "- name: '@komova/kmv-compaction-tool-result-pruner'",
      '  config:',
      '    thresholdChars: 100',
      '    headChars: 20',
      '    tailChars: 10',
      "- name: '@komova/kmv-compaction-basic'",
      '  config:',
      '    thresholdRatio: 0.5',
      '    headroomTokens: 4000',
      '    modelPolicies:',
      '      - provider: mock',
      '        model: small',
      '        quoteBeforeSummary: false',
      '        headroomTokens: 0',
      '        maxTokens: 32',
      '        minSummaryTokens: 16',
      '    retainTail: true',
      '    quoteBeforeSummary: true',
      '    includeFailedToolCalls: true',
      '    retainRatio: 0.125',
      '    minSummaryTokens: 2000',
      '    maxSummaryOmissions: 2',
      '    summaryToolResultLimits:',
      '      thresholdChars: 4000',
      '    maxPressureFailures: 4',
      '    auto: false',
    ])

    const unloaded = [...loaded.loader.entries()]
      .filter(entry => entry.fiber === undefined && !entry.disabled)
      .map(entry => entry.options.name)
    expect(unloaded).toEqual([])
    expect(loaded.get('toolResultPruner')).toBeInstanceOf(ToolResultPruner)
    expect(loaded.get('compaction')).toBeInstanceOf(BasicCompactionEngine)
    expect((loaded.compaction as BasicCompactionEngine).config.modelPolicies[0]?.quoteBeforeSummary).toBe(false)
    expect((loaded.compaction as BasicCompactionEngine).config).toMatchObject({
      thresholdRatio: 0.5,
      headroomTokens: 4000,
      modelPolicies: [{ provider: 'mock', model: 'small', headroomTokens: 0, maxTokens: 32, minSummaryTokens: 16 }],
      retainTail: true,
      quoteBeforeSummary: true,
      includeFailedToolCalls: true,
      retainRatio: 0.125,
      minSummaryTokens: 2000,
      maxSummaryOmissions: 2,
      // A partly given limits object keeps the defaults of the budgets it leaves out.
      summaryToolResultLimits: { thresholdChars: 4000, headChars: 1536, tailChars: 448 },
      maxPressureFailures: 4,
      auto: false,
    })
  })

  it('rejects stale token-meter config after Schemastery normalization', async () => {
    context = new Context()
    await context.plugin(PersistedSessionDataService)
    await context.plugin(SessionProjectionRegistry)
    await expect(context.plugin(TokenMeter, {
      contextWindow: 4096,
    } as never)).rejects.toThrow(/TokenMeterConfig: unknown key "contextWindow"/)
  })

  it('rejects stale compaction-basic config after Schemastery normalization', async () => {
    context = new Context()
    await context.plugin(LlmRuntime)
    await context.plugin(SessionStore)
    await context.plugin(PersistedSessionDataService)
    await context.plugin(SessionProjectionRegistry)
    await context.plugin(TokenMeter)
    await expect(context.plugin(BasicCompactionEngine, {
      models: { legacy: { thresholdRatio: 0.5 } },
    } as never)).rejects.toThrow(/BasicCompactionConfig: unknown key "models"/)
  })

  it('rejects a capacity-independent merged ratio conflict during plugin load', async () => {
    context = new Context()
    await context.plugin(LlmRuntime)
    await context.plugin(SessionStore)
    await context.plugin(PersistedSessionDataService)
    await context.plugin(SessionProjectionRegistry)
    await context.plugin(TokenMeter)
    await expect(context.plugin(BasicCompactionEngine, {
      retainTail: true,
      retainRatio: 0.2,
      modelPolicies: [{
        provider: 'test-provider',
        model: 'test-model',
        thresholdRatio: 0.1,
      }],
    })).rejects.toThrow(/modelPolicies\[0\]: retainRatio \(0.2\).*thresholdRatio \(0.1\)/)
  })

  it('rejects an out-of-range model-policy quote ratio during plugin load', async () => {
    context = new Context()
    await context.plugin(LlmRuntime)
    await context.plugin(SessionStore)
    await context.plugin(PersistedSessionDataService)
    await context.plugin(SessionProjectionRegistry)
    await context.plugin(TokenMeter)
    await expect(context.plugin(BasicCompactionEngine, {
      quoteRatio: 0.2,
      modelPolicies: [{
        provider: 'test-provider',
        model: 'test-model',
        quoteRatio: 1.5,
      }],
    })).rejects.toThrow(/modelPolicies\[0\]\.quoteRatio \(1\.5\) must be a number in \(0, 1\]/)
  })

  it('rejects an incomplete model-policy summarization pair during plugin load', async () => {
    context = new Context()
    await context.plugin(LlmRuntime)
    await context.plugin(SessionStore)
    await context.plugin(PersistedSessionDataService)
    await context.plugin(SessionProjectionRegistry)
    await context.plugin(TokenMeter)
    await expect(context.plugin(BasicCompactionEngine, {
      summarizationProvider: 'default-provider',
      summarizationModel: 'default-model',
      modelPolicies: [{
        provider: 'test-provider',
        model: 'test-model',
        summarizationModel: '',
      }],
    })).rejects.toThrow(/modelPolicies\[0\].*must be set together/)
  })
})
