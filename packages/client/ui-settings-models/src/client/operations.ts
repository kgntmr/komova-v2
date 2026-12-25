/**
 * The Host reads and writes the Models cards perform, as callbacks built in the
 * plugin body. Cards receive these instead of a context: the outcomes name what
 * a card renders — a stored view, a stale revision, a refusal message — so the
 * failure codes and Remote namespaces stay in the apply world.
 */

import type { Context as ClientContext } from '@komova/cordis'
import type {
  LlmDiscoveredModel, LlmModelDiscoveryRequest,
  SettingsNamespaceView, SettingsPathOpView,
} from '@komova/kmv-api-remotes/client'

/** What one namespace write answered. */
export type SettingsWriteOutcome =
  /** Committed; the view carries the stored user subtree and the new revision. */
  | { readonly kind: 'written'; readonly view: SettingsNamespaceView }
  /**
   * The stored revision moved after the card read it, so the draft is stale.
   * The message stays for callers that report the Host diagnostic as it is.
   */
  | { readonly kind: 'conflict'; readonly message: string }
  /** The gateway did not confirm whether the Host committed the change. */
  | { readonly kind: 'unconfirmed'; readonly message: string }
  /** The Host refused the mutation. */
  | { readonly kind: 'refused'; readonly message: string }

/** What one endpoint interrogation answered. */
export type ModelDiscoveryOutcome =
  /** The candidates the provider disclosed, in its own order. */
  | { readonly kind: 'found'; readonly models: readonly LlmDiscoveredModel[] }
  /** The interrogation was refused, with the Host's own diagnostic. */
  | { readonly kind: 'refused'; readonly message: string }

/** The models a newly configured provider offers for new chats. */
export type StartingModels =
  /** Listed in the Host's order; `selected` is the saved default when it is one of them, else the first. */
  | { readonly kind: 'listed'; readonly models: readonly { readonly id: string; readonly name: string }[]; readonly selected: string }
  /** The provider listed none; the message is its own diagnostic when it gave one. */
  | { readonly kind: 'unavailable'; readonly message?: string }

/** The Host operations the Models page and its cards invoke. */
export interface ModelsOperations {
  /**
   * Store one credential literal under its reference.
   * @param ref - credential reference name.
   * @param value - the literal to store.
   * @returns the refusal message, or undefined once stored.
   */
  storeCredential(ref: string, value: string): Promise<string | undefined>
  /**
   * Remove one credential reference (idempotent).
   * @param ref - credential reference name.
   * @returns the refusal message, or undefined once removed.
   */
  removeCredential(ref: string): Promise<string | undefined>
  /**
   * Apply path operations to one settings namespace.
   * @param ns - settings namespace identity.
   * @param ops - ordered path operations against the stored section, as the
   * wire takes them (the Remote signature owns the array).
   * @param expectedRevision - revision the draft was opened at, or undefined to write unfenced.
   * @returns the write outcome the card renders from.
   */
  writeSettings(
    ns: string,
    ops: SettingsPathOpView[],
    expectedRevision: number | undefined,
  ): Promise<SettingsWriteOutcome>
  /**
   * Ask a provider endpoint what models it serves.
   * @param settingsNs - namespace whose adapter family answers.
   * @param request - endpoint facts as the form currently shows them.
   * @returns the candidates, or the refusal.
   */
  discoverModels(settingsNs: string, request: LlmModelDiscoveryRequest): Promise<ModelDiscoveryOutcome>
  /**
   * Read the models one configured provider offers for new chats.
   * @param provider - provider route id.
   * @returns the listed models, or why there are none.
   */
  startingModels(provider: string): Promise<StartingModels>
  /**
   * Save the model new chats start with; its reasoning effort returns to the provider default.
   * @param provider - provider route id.
   * @param model - provider-owned model id.
   * @returns the refusal message, or undefined once saved.
   */
  saveDefaultModel(provider: string, model: string): Promise<string | undefined>
}

/**
 * Bind the page's Host operations to the plugin's own Remote namespaces.
 * @param ctx - the page plugin's context, which declares `remote:credentials`,
 * `remote:llm`, `remote:models`, and `remote:settings` in its own `inject`.
 * @returns the callbacks the section and its cards are injected with.
 */
export function createModelsOperations(ctx: ClientContext): ModelsOperations {
  return {
    storeCredential: async (ref, value) => {
      const response = await ctx.remote.credentials.set(ref, value)
      return response.ok ? undefined : response.error.message
    },
    removeCredential: async (ref) => {
      const response = await ctx.remote.credentials.unset(ref)
      return response.ok ? undefined : response.error.message
    },
    writeSettings: async (ns, ops, expectedRevision) => {
      const response = await ctx.remote.settings.mutate(ns, ops, expectedRevision)
      if (response.ok) return { kind: 'written', view: response.value }
      const { code, message } = response.error
      if (code === 'settings/conflict') return { kind: 'conflict', message }
      if (code === 'settings/rejected') return { kind: 'refused', message }
      return { kind: 'unconfirmed', message }
    },
    discoverModels: async (settingsNs, request) => {
      const response = await ctx.remote.llm.discoverModels(settingsNs, request)
      return response.ok
        ? { kind: 'found', models: response.value }
        : { kind: 'refused', message: response.error.message }
    },
    startingModels: async (provider) => {
      const response = await ctx.remote.models.catalog()
      if (!response.ok) return { kind: 'unavailable', message: response.error.message }
      const { default: saved, failures, groups } = response.value
      const models = groups.find(group => group.id === provider)?.models ?? []
      const first = models[0]
      if (first === undefined) {
        const failure = failures.find(candidate => candidate.id === provider)
        return { kind: 'unavailable', ...failure === undefined ? {} : { message: failure.message } }
      }
      const kept = saved.provider === provider && models.some(model => model.id === saved.model)
      return { kind: 'listed', models: models.map(({ id, name }) => ({ id, name })), selected: kept ? saved.model : first.id }
    },
    saveDefaultModel: async (provider, model) => {
      const response = await ctx.remote.settings.mutate('agent-default-model', [
        { op: 'set', path: ['provider'], value: provider },
        { op: 'set', path: ['model'], value: model },
        { op: 'unset', path: ['reasoningEffort'] },
      ], undefined)
      return response.ok ? undefined : response.error.message
    },
  }
}
