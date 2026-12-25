/** The standalone SDK-minimal bundle's complete declared Cordis tree. */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseEntryYaml } from '@komova/cordis-plugin-include'

function packageName(specifier: string): string {
  return specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]!
}

describe('kmv-sdk-minimal bundle', () => {
  it('declares one standalone allowlisted tree with every row dependency', () => {
    const root = fileURLToPath(new URL('..', import.meta.url))
    const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
      kmv?: { bundle?: { patch?: string } }
    }
    expect(manifest.kmv?.bundle?.patch).toBe('./cordis.patch.yml')
    const patches = parseEntryYaml(readFileSync(resolve(root, manifest.kmv!.bundle!.patch!), 'utf8')) as Array<{ insert?: Array<{ id?: string; inject?: string[]; name?: string; config?: Record<string, unknown>; disabled?: unknown }> }>
    expect(patches).toHaveLength(1)
    const rows = patches[0]?.insert ?? []
    expect(rows.map(row => [row.id, row.name])).toEqual([
      ['sdk-app-startup', '@komova/kmv-sdk-app'],
      ['sdk-jsonrpc-server', '@komova/kmv-sdk-jsonrpc-server'],
      ['deepseek-llm-api-extensions', '@komova/kmv-deepseek-llm-api-extensions'],
      ['session-log-deepseek', '@komova/kmv-session-log-deepseek'],
      ['plugin-package-inventory-deepseek', '@komova/kmv-plugin-package-inventory-deepseek'],
      ['komova-auth', '@komova/kmv-komova-auth'],
      ['llm-deepseek', '@komova/kmv-llm-deepseek-api-key'],
      ['sandbox', '@komova/kmv-sandbox-local'],
      ['filesystem', '@komova/kmv-fs-local'],
      ['attachment-local', '@komova/kmv-attachment-local'],
      ['tool-fs', '@komova/kmv-tool-fs'],
      ['working-directory', '@komova/kmv-working-directory'],
      ['working-directory-context', '@komova/kmv-working-directory-context'],
      ['session-projection', '@komova/kmv-session-projection'],
      ['token-meter', '@komova/kmv-token-meter'],
      ['compaction-basic', '@komova/kmv-compaction-basic'],
      ['image-offload', '@komova/kmv-compaction-image-offload'],
      ['sandbox-policy', '@komova/kmv-sandbox-policy'],
      ['subprocess', '@komova/kmv-subprocess-local'],
      ['pty', '@komova/kmv-terminal'],
      ['terminal-bash', '@komova/kmv-terminal-bash'],
      ['terminal-pwsh', '@komova/kmv-terminal-bash'],
      ['timer', '@komova/cordis-plugin-timer'],
      ['llm', '@komova/kmv-llm'],
      ['session', '@komova/kmv-session-store'],
      ['session-title', '@komova/kmv-session-title'],
      ['system-prompt', '@komova/kmv-system-prompt'],
      ['tools', '@komova/kmv-tools'],
      ['tool-registry-native', '@komova/kmv-tool-registry-native'],
      ['mcp-resources', '@komova/kmv-mcp-resources'],
      ['agent', '@komova/kmv-agent'],
      ['llm-retry', '@komova/kmv-llm-retry'],
      ['jobs', '@komova/kmv-jobs-local'],
      ['agent-loop', '@komova/kmv-agent-loop'],
      ['persistent-bash', '@komova/kmv-tool-bash-persistent'],
      ['persistent-pwsh', '@komova/kmv-tool-pwsh-persistent'],
      ['sessions', '@komova/kmv-session-persistence-jsonl'],
      ['session-data-persisted', '@komova/kmv-session-data-persisted'],
      ['session-checkpoint-policy', '@komova/kmv-session-checkpoint-policy'],
    ])
    expect(rows.find(row => row.id === 'sdk-app-startup')?.config).toEqual({ profile: 'sdk-minimal' })
    expect(rows.find(row => row.id === 'sdk-jsonrpc-server')).toMatchObject({
      inject: ['sdkAppStartup', 'loader'],
      config: { maxTokensAsSuccess: false },
    })
    expect(rows.find(row => row.id === 'llm-deepseek')?.config).toEqual({
      apiKeyEnv: 'DEEPSEEK_API_KEY',
      defaultContextWindow: { __jsExpr: 'Number(process.env.KMV_CONTEXT_WINDOW ?? 1000000)' },
      streamIdleTimeoutMs: 172800000,
    })
    expect(rows.find(row => row.id === 'system-prompt')?.config).toEqual({
      includeKomovaIdentity: false,
      includeRuntimeContext: false,
      personaPrefix: { __jsExpr: "process.env.KMV_SYSTEM_PROMPT ?? 'You are a helpful software engineer assistant.'" },
    })
    expect(rows.find(row => row.id === 'agent-loop')?.config).toBeUndefined()
    expect(rows.find(row => row.id === 'tool-fs')?.config).toEqual({ read: false, readImage: true, write: false, edit: false })
    expect(rows.find(row => row.id === 'compaction-basic')?.config).toBeUndefined()
    expect(rows.find(row => row.id === 'terminal-bash')).toMatchObject({
      disabled: { __jsExpr: "process.platform === 'win32'" },
    })
    expect(rows.find(row => row.id === 'terminal-pwsh')).toMatchObject({
      disabled: { __jsExpr: "process.platform !== 'win32'" },
      config: { shellDialect: 'pwsh', timeoutMs: 300000 },
    })
    expect(Object.keys(manifest.dependencies ?? {}).sort()).toEqual(
      [...new Set(rows.map(row => row.name).filter((name): name is string => name !== undefined).map(packageName))].sort(),
    )
  })
})
