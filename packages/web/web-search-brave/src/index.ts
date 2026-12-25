/**
 * Brave Search backend for the web access seam (`ctx.web`).
 * @module @komova/kmv-web-search-brave
 */
import type { Context, Volatile } from '@komova/cordis'
import z from '@komova/schemastery'
import { credentialRef, credentialRefConfigured, resolveCredentialRef } from '@komova/kmv-credentials'
import type {} from '@komova/kmv-web'
import { BRAVE_DEFAULT_BASE_URL, BRAVE_DEFAULT_COUNT, BRAVE_MAX_COUNT, BraveSearchProvider } from './provider.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'web-search-brave'

/** The web seam this provider registers into. */
export const inject = ['web']

/** Plugin config; every field has a default. */
export interface Config {
  /** Credential reference holding the Brave Search API key; defaults to `BRAVE_API_KEY`. */
  apiKeyEnv: Volatile<string>
  /** Results requested per search, 1 to 20. */
  count: Volatile<number>
  /** Web Search API base; `/web/search` is appended. */
  baseURL: Volatile<string>
}

export const Config = z.object({
  apiKeyEnv: z.string().role('credential-ref').default('BRAVE_API_KEY').volatile(),
  count: z.number().step(1).min(1).max(BRAVE_MAX_COUNT).default(BRAVE_DEFAULT_COUNT).volatile(),
  baseURL: z.string().default(BRAVE_DEFAULT_BASE_URL).volatile(),
})

/**
 * Register the Brave search provider with `ctx.web`.
 * @param ctx - plugin context supplying the web service and the credentials.
 * @param config - live provider settings, read by each search.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.web.registerSearchProvider(new BraveSearchProvider(() => {
    const reference = credentialRef(config.apiKeyEnv.get())
    return {
      baseURL: config.baseURL.get().replace(/\/+$/u, ''),
      count: config.count.get(),
      apiKeyEnv: reference,
      resolveKey: () => resolveCredentialRef(ctx, reference),
      keyConfigured: () => credentialRefConfigured(ctx, reference),
    }
  }))
}
