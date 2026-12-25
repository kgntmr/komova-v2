// @vitest-environment jsdom
import { contextMenuHook, responsiveHooks, themeHooks } from '@komova/kmv-client-test-runtime'
/** First-run provider prompt behavior over the shared Models join. */
import type { GlobalStandardProps } from '@komova/kmv-client-ui-slots/client'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Schema from '@komova/schemastery'
import type { SettingsNamespaceView } from '@komova/kmv-api-remotes/client'
import type { JsonValue } from '@komova/kmv-util-values'
import { allowAllAccess, bindSnapshotSelector, RemoteError } from '@komova/kmv-client-test-runtime'
import { createSnapshotStore } from '@komova/kmv-client-store'
import { KomovaOnboardingDialog } from '../src/client/KomovaOnboardingDialog.tsx'
import type { KomovaOnboardingDialogProps } from '../src/client/KomovaOnboardingDialog.tsx'
import { SettingsDescribeMirror } from '@komova/kmv-client-ui-settings/src/client/settings-mirror.ts'
import { ModelsSettingsStore } from '../src/client/store.ts'
import { createModelsOperations } from '../src/client/operations.ts'
import { en } from '../src/client/locales.ts'
import { settingsSchema } from './settings-schema.client.ts'

// Every fixture carries the resource hook the resources plugin merges into GlobalStandardProps.
const useResource = (() => ({ status: 'none' as const, value: undefined, failure: undefined, reload: () => {} })) as GlobalStandardProps['useResource']
const usePanelInfo: GlobalStandardProps['usePanelInfo'] = selector => selector({ activePanelId: null })

afterEach(() => {
  cleanup()
  document.getElementById('root')?.remove()
})

/** Credentials answers over the Remote carrier, which has no envelope. */
function remoteOk<T>(value: T) {
  return { ok: true as const, value }
}
function remoteFail(message: string) {
  return { ok: false as const, error: new RemoteError('gateway/internal', message, {}) }
}

const DeepSeekConfig = Schema.object({
  apiKeyEnv: Schema.string().role('credential-ref'),
  baseURL: Schema.string().pattern(/^https:\/\//),
  reasoningEffort: Schema.union(['off', 'low', 'high', 'max']),
  defaultContextWindow: Schema.number().step(1).min(1),
  models: Schema.array(Schema.object({
    id: Schema.string().required(),
    name: Schema.string(),
    description: Schema.string(),
    contextWindow: Schema.number().step(1).min(1),
  })),
})

type AttentionSnapshot = Parameters<Parameters<KomovaOnboardingDialogProps['useSessionStatus']>[0]>[0]
const noAttention: AttentionSnapshot = new Map()
const useSessionStatus: KomovaOnboardingDialogProps['useSessionStatus'] = selector => selector(noAttention)

function deepSeekNamespace(apiKeyEnv: string | null): SettingsNamespaceView {
  const value = apiKeyEnv === null ? {} : { apiKeyEnv }
  return {
    ns: 'llm-deepseek',
    schema: JSON.parse(JSON.stringify(DeepSeekConfig.toJSON())) as JsonValue,
    value,
    base: value,
    user: {},
    autoGenerate: true, applies: 'live',
    secrets: [],
    revision: 0,
  }
}

/** Pick the DeepSeek route in the open step. */
function chooseDeepSeek(): void {
  fireEvent.change(screen.getByLabelText(en.provider), { target: { value: 'deepseek-official' } })
}

function komova(options: {
  provider?: boolean
  providerSettingsNs?: string
  providerActive?: boolean
  settingsNamespace?: boolean
  apiKeyEnv?: string | null
  configured?: () => boolean
  credential?: { source?: string; writable: boolean }
  describeFailure?: string
  settingsWritable?: boolean
  providersFailure?: string
  setFailure?: string
  automatic?: boolean
  models?: boolean
  catalogFailure?: string
  savedDefault?: { provider: string; model: string }
  providerFailure?: string
  catalogGate?: Promise<undefined>
  saveFailure?: string
} = {}) {
  if (document.getElementById('root') === null) {
    const appRoot = document.createElement('div')
    appRoot.id = 'root'
    document.body.append(appRoot)
  }
  let fileConfigured = false
  const configured = options.configured ?? (() => fileConfigured)
  const apiKeyEnv = options.apiKeyEnv === undefined ? 'DEEPSEEK_API_KEY' : options.apiKeyEnv
  const mutate = vi.fn(() => Promise.resolve(options.saveFailure === undefined
    ? remoteOk(deepSeekNamespace(apiKeyEnv))
    : remoteFail(options.saveFailure)))
  const set = vi.fn((_ref: string, _value: string) => {
    if (options.setFailure !== undefined) return Promise.resolve(remoteFail(options.setFailure))
    fileConfigured = true
    return Promise.resolve(remoteOk(undefined))
  })
  const groups = options.models === false ? [] : [{ id: 'deepseek-official', name: 'DeepSeek', models: [
    { id: 'flash', name: 'Flash' }, { id: 'pro', name: 'Pro' },
  ] }]
  const failures = options.providerFailure === undefined
    ? []
    : [{ id: 'deepseek-official', name: 'DeepSeek', message: options.providerFailure }]
  const catalog = vi.fn(async () => {
    await options.catalogGate
    return options.catalogFailure === undefined
      ? remoteOk({
        default: options.savedDefault ?? { provider: 'other', model: 'old' }, routableProviders: ['deepseek-official'], failures, groups,
      })
      : remoteFail(options.catalogFailure)
  })
  const face = {
    llm: {
      listProviders: () => {
        if (options.providersFailure !== undefined) return Promise.resolve(remoteFail(options.providersFailure))
        return Promise.resolve(remoteOk(
          options.provider === false || options.providerActive === false
            ? []
            : [{ id: 'deepseek-official', name: 'DeepSeek' }],
        ))
      },
      listConfigurableProviders: () => Promise.resolve(remoteOk(
        options.provider === false
          ? []
          : [{
            provider: 'deepseek-official',
            displayName: 'DeepSeek',
            settingsNs: options.providerSettingsNs ?? 'llm-deepseek',
            settingsPath: [],
          }],
      )),
      discoverModels: () => Promise.resolve(remoteOk([])),
    },
    settings: {
      describe: () => Promise.resolve(remoteOk({
        writable: options.settingsWritable ?? true,
        hasDocument: false,
        namespaces: options.settingsNamespace === false ? [] : [deepSeekNamespace(apiKeyEnv)],
      })),
      mutate,
    },
    credentials: {
      describe: () => options.describeFailure === undefined
        ? Promise.resolve(remoteOk({
          DEEPSEEK_API_KEY: {
            configured: configured(),
            ...configured() && options.credential?.source !== undefined
              ? { source: options.credential.source }
              : {},
            writable: options.credential?.writable ?? true,
          },
        }))
        : Promise.resolve(remoteFail(options.describeFailure)),
      set,
    },
  }
  // The page plugin's context, scripted down to the namespaces it reaches.
  const ctx = { remote: { ...face, models: {
    initializeDefaultModel: async () => ({ ok: true, value: undefined }), catalog,
  } } } as never
  const operations = createModelsOperations(ctx)
  const controller = new ModelsSettingsStore(ctx, settingsSchema, new SettingsDescribeMirror(ctx))
  const openSection = vi.fn()
  const complete = vi.fn()
  const unusedHook = (() => { throw new Error('unused standard hook') }) as never
  const automatic = createSnapshotStore(options.automatic ?? true)
  const props: KomovaOnboardingDialogProps = {
    stepId: 'ai-provider',
    complete,
    openSection,
    renderSlot: (_name, _props, options) => options?.fallback,
    useSessions: unusedHook,
    useSessionStatus,
    usePanelInfo, useSessionRetainInfo: () => undefined, useResource,
    useWorkspaces: unusedHook,
    ...allowAllAccess,
    useContextMenu: contextMenuHook(),
    ...responsiveHooks(), ...themeHooks(),
    controller,
    useModels: bindSnapshotSelector(controller.store),
    useAutomatic: bindSnapshotSelector(automatic),
    operations,
    schema: settingsSchema,
    t: key => en[key],
  }
  return {
    automatic, controller, complete, openSection, props, mutate, set,
    configure: () => { fileConfigured = true },
  }
}

describe('KomovaOnboardingDialog', () => {
  it('renders when the shell root is absent', async () => {
    const h = komova()
    document.getElementById('root')!.remove()
    render(<KomovaOnboardingDialog {...h.props} />)
    expect(await screen.findByRole('dialog', { name: en.onboardingTitle })).toBeTruthy()
  })

  it('loads a credential-only modal, inerts the product, and focuses the key', async () => {
    const h = komova()
    render(<KomovaOnboardingDialog {...h.props} />)
    expect(await screen.findByRole('dialog', { name: en.onboardingTitle })).toBeTruthy()
    expect(document.getElementById('root')?.inert).toBe(true)
    expect(screen.getByText(en.onboardingDescription)).toBeTruthy()
    expect(screen.getByLabelText<HTMLSelectElement>(en.provider).value).toBe('')
    expect(screen.queryByLabelText(en.keyInput)).toBeNull()
    chooseDeepSeek()
    const key = screen.getByLabelText<HTMLInputElement>(en.keyInput)
    await waitFor(() => { expect(document.activeElement).toBe(key) })
    expect(screen.queryByText(en.customized)).toBeNull()
  })

  it('cannot be dismissed implicitly and restores the previous inert state', async () => {
    const h = komova()
    const appRoot = document.getElementById('root')!
    appRoot.inert = true
    const view = render(<KomovaOnboardingDialog {...h.props} />)
    await screen.findByRole('dialog')

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(document.querySelector('[class*="mask"]')!)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(h.complete).not.toHaveBeenCalled()

    view.unmount()
    expect(appRoot.inert).toBe(true)
  })

  it('requires a non-blank key before Save and continue is available', async () => {
    const h = komova()
    render(<KomovaOnboardingDialog {...h.props} />)
    await screen.findByRole('dialog')
    const save = screen.getByRole<HTMLButtonElement>('button', { name: en.onboardingSave })
    expect(save.disabled).toBe(true)
    chooseDeepSeek()
    fireEvent.change(screen.getByLabelText(en.keyInput), { target: { value: '   ' } })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: en.onboardingSave }).disabled).toBe(true)
    expect(screen.getByText(en.keyRequired)).toBeTruthy()
    expect(h.set).not.toHaveBeenCalled()
  })

  it('keeps the modal open and reports a refused credential write', async () => {
    for (const [options, message] of [
      [{ setFailure: 'credential was rejected' }, 'credential was rejected'],
    ] as const) {
      const h = komova(options)
      const view = render(<KomovaOnboardingDialog {...h.props} />)
      await screen.findByRole('dialog')
      chooseDeepSeek()
      fireEvent.change(screen.getByLabelText(en.keyInput), { target: { value: 'sk-live' } })
      fireEvent.click(screen.getByRole('button', { name: en.onboardingSave }))
      expect(await screen.findByText(message)).toBeTruthy()
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(screen.getByRole<HTMLButtonElement>('button', { name: en.onboardingSave }).disabled).toBe(false)
      expect(h.complete).not.toHaveBeenCalled()
      expect(h.mutate).not.toHaveBeenCalled()
      view.unmount()
    }
  })

  it('allows configure-later dismissal without opening settings', async () => {
    const h = komova()
    render(<KomovaOnboardingDialog {...h.props} />)
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: en.onboardingLater }))
    expect(h.complete).toHaveBeenCalledOnce()
    expect(h.openSection).not.toHaveBeenCalled()
    expect(h.set).not.toHaveBeenCalled()
    expect(h.mutate).not.toHaveBeenCalled()
  })

  it('does not block the product when no provider can be set up', async () => {
    for (const h of [
      komova({ describeFailure: 'credentials service is absent' }),
      komova({ credential: { writable: false } }),
      komova({ settingsWritable: false }),
      komova({ providersFailure: 'the provider directory is unavailable' }),
      komova({ providerActive: false }),
      komova({ settingsNamespace: false }),
      komova({ apiKeyEnv: null }),
    ]) {
      const view = render(<KomovaOnboardingDialog {...h.props} />)
      await act(async () => { await h.controller.load() })
      expect(screen.queryByRole('dialog')).toBeNull()
      await waitFor(() => { expect(h.complete).toHaveBeenCalledOnce() })
      expect(h.openSection).not.toHaveBeenCalled()
      view.unmount()
    }
  })

  it('skips an absent adapter and an already-configured environment credential', async () => {
    for (const h of [
      komova({ provider: false }),
      komova({ providerSettingsNs: '' }),
      komova({ configured: () => true, credential: { source: 'env', writable: false } }),
    ]) {
      const view = render(<KomovaOnboardingDialog {...h.props} />)
      await act(async () => { await h.controller.load() })
      expect(screen.queryByRole('dialog')).toBeNull()
      await waitFor(() => { expect(h.complete).toHaveBeenCalledOnce() })
      view.unmount()
    }
  })

  it('closes when an external credential invalidation refreshes the shared join', async () => {
    const h = komova()
    render(<KomovaOnboardingDialog {...h.props} />)
    await screen.findByRole('dialog')
    h.configure()
    await act(async () => { await h.controller.load() })
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
    expect(h.complete).toHaveBeenCalledOnce()
  })
})

it('offers account choice before reusing the existing API key editor', async () => {
  const h = komova()
  h.props.renderSlot = (_name, owner: unknown) => <button onClick={(owner as { useApiKey: () => void }).useApiKey}>Choose API key</button>
  render(<KomovaOnboardingDialog {...h.props} />)
  await waitFor(() => { expect(screen.getByRole('button', { name: 'Choose API key' })).toBeTruthy() })
  fireEvent.click(screen.getByRole('button', { name: 'Choose API key' }))
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(h.complete).not.toHaveBeenCalled()
})
it('explicit account-menu setup reuses the editor without another login choice', async () => {
  const h = komova({ configured: () => true })
  h.props.explicit = true
  const choice = vi.fn()
  h.props.renderSlot = (_name, _owner, options) => { choice(); return options?.fallback }
  render(<KomovaOnboardingDialog {...h.props} />)
  await waitFor(() => { expect(screen.getByRole('dialog')).toBeTruthy() })
  expect(choice).not.toHaveBeenCalled()
  expect(h.complete).not.toHaveBeenCalled()
})

it('keeps an open step after automatic onboarding turns off', async () => {
  const h = komova()
  render(<KomovaOnboardingDialog {...h.props} />)
  await waitFor(() => { expect(screen.getByRole('dialog')).toBeTruthy() })
  act(() => { h.automatic.set(false) })
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(h.complete).not.toHaveBeenCalled()
})

it('completes without loading when automatic onboarding is off at mount', () => {
  const h = komova({ automatic: false })
  const load = vi.spyOn(h.controller, 'load')
  const { container } = render(<KomovaOnboardingDialog {...h.props} />)
  expect(container.innerHTML).toBe('')
  expect(h.complete).toHaveBeenCalled()
  expect(load).not.toHaveBeenCalled()
})

it('keeps explicit API key setup available when automatic onboarding is disabled', async () => {
  const h = komova({ automatic: false })
  h.props.explicit = true
  render(<KomovaOnboardingDialog {...h.props} />)
  await waitFor(() => { expect(screen.getByRole('dialog')).toBeTruthy() })
  expect(h.complete).not.toHaveBeenCalled()
})

describe('first model', () => {
  async function saveKey(h: ReturnType<typeof komova>): Promise<void> {
    render(<KomovaOnboardingDialog {...h.props} />)
    await screen.findByRole('dialog')
    chooseDeepSeek()
    fireEvent.change(screen.getByLabelText(en.keyInput), { target: { value: 'sk-live' } })
    fireEvent.click(screen.getByRole('button', { name: en.onboardingSave }))
    await screen.findByRole('dialog', { name: en.onboardingModelTitle })
  }

  it('asks for a model once the key is stored and saves it as the default', async () => {
    const h = komova()
    await saveKey(h)
    expect(h.set).toHaveBeenCalledExactlyOnceWith('DEEPSEEK_API_KEY', 'sk-live')
    // The provider is usable by now, which must not end the step before a model is saved.
    expect(h.complete).not.toHaveBeenCalled()
    const model = screen.getByLabelText<HTMLSelectElement>(en.model)
    await waitFor(() => { expect(model.value).toBe('flash') })
    fireEvent.change(model, { target: { value: 'pro' } })
    fireEvent.click(screen.getByRole('button', { name: en.onboardingStart }))
    await waitFor(() => { expect(h.complete).toHaveBeenCalledOnce() })
    expect(h.mutate).toHaveBeenCalledExactlyOnceWith('agent-default-model', [
      { op: 'set', path: ['provider'], value: 'deepseek-official' },
      { op: 'set', path: ['model'], value: 'pro' },
      { op: 'unset', path: ['reasoningEffort'] },
    ], undefined)
  })

  it('starts from the saved default when this provider still lists it', async () => {
    const h = komova({ savedDefault: { provider: 'deepseek-official', model: 'pro' } })
    await saveKey(h)
    await waitFor(() => { expect(screen.getByLabelText<HTMLSelectElement>(en.model).value).toBe('pro') })
  })

  it('stays open and shows why the model could not be saved', async () => {
    const h = komova({ saveFailure: 'settings are read-only' })
    await saveKey(h)
    await waitFor(() => { expect(screen.getByLabelText<HTMLSelectElement>(en.model).value).toBe('flash') })
    fireEvent.click(screen.getByRole('button', { name: en.onboardingStart }))
    expect((await screen.findByRole('alert')).textContent).toBe('settings are read-only')
    expect(h.complete).not.toHaveBeenCalled()
  })

  it('ignores a model list that arrives after the step closed', async () => {
    const gate = Promise.withResolvers<undefined>()
    const h = komova({ catalogGate: gate.promise })
    await saveKey(h)
    cleanup()
    gate.resolve(undefined)
    await gate.promise
    expect(h.mutate).not.toHaveBeenCalled()
  })

  it.each([
    [{ models: false }, en.onboardingModelsEmpty],
    [{ catalogFailure: 'catalog offline' }, 'catalog offline'],
    [{ models: false, providerFailure: 'key refused' }, 'key refused'],
  ])('lets the user leave when no model is listed', async (options, message) => {
    const h = komova(options)
    await saveKey(h)
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: en.onboardingStart }).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: en.onboardingLater }))
    expect(h.complete).toHaveBeenCalledOnce()
    expect(h.mutate).not.toHaveBeenCalled()
  })
})
