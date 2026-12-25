/**
 * First-run provider step. Readiness comes from the same
 * provider/settings/credential join as the Models page: any provider the user
 * can already talk to ends the step, and only a user with none is asked to
 * choose one. Every provider that needs just an API key is offered in name
 * order with none preselected. The step reuses that page's credential editor
 * in the onboarding plugin's shared modal, then saves the first model.
 */
import type { TrackProductEvent } from '@komova/kmv-client-product-analytics/client'
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import type { ObservableSnapshot, SnapshotStore } from '@komova/kmv-client-store'
import type { InjectFace, PropsRuntime, PropsRenderSlots } from '@komova/kmv-client-ui-slots/client'
import type { ModelsSettingsState, ModelsSettingsStore } from './store.ts'
import { onboardingChoices, onboardingReadiness } from './store.ts'
import type { ModelsOperations } from './operations.ts'
import type { SettingsSchemaOperations } from './schema-operations.ts'
import { EditorFooter } from './EditorFooter.tsx'
import { FirstModelStep } from './FirstModelStep.tsx'
import { ProviderEditor } from './ProviderEditor.tsx'
import type {} from './slot-contract.ts'
import type { en } from './locales.ts'
import { OnboardingModal } from './OnboardingModal.tsx'
import styles from './KomovaOnboardingDialog.module.css'
import fields from './ModelsSection.module.css'

/** Registration-side dependencies of {@link KomovaOnboardingDialog}. */
export interface KomovaOnboardingInjected {
  /** Desktop-only event collection. */
  track?: TrackProductEvent
  hooks: {
    /** Shared Models-page join state, bound by the slot renderer. */
    models: SnapshotStore<ModelsSettingsState>
    /**
     * Whether first-run setup should show automatically; the step reads it once when it mounts, so a later change
     * never withdraws a step that already took its turn. Explicit requests remain available.
     */
    automatic: ObservableSnapshot<boolean>
  }
  /** Shared Models-page join controller. */
  controller: ModelsSettingsStore
  /** The Host operations the reused Models credential editor writes through. */
  operations: ModelsOperations
  /** Settings schema and immutable path callbacks. */
  schema: SettingsSchemaOperations
  /** Feature copy. */
  t: (key: keyof typeof en) => string
}

/** Slot owner props plus the feature's injected dependencies. */
export type KomovaOnboardingDialogProps =
  PropsRuntime<'settings.onboarding'> & PropsRenderSlots<'settings.models.sign-in'> & InjectFace<KomovaOnboardingInjected>

/* v8 ignore next 3 -- closed-union defaults only defend future source widening */
function assertNever(_value: never): never {
  throw /* plain-error: unreachable exhaustiveness guard for the closed onboarding state union */ new Error('unexpected provider onboarding state')
}

/**
 * Ask a first-run user to choose an AI provider while none can serve requests
 * and at least one accepts an API key here.
 * @param props - settings-shell owner state and Models feature dependencies.
 * @returns the onboarding modal or null when onboarding needs no intervention.
 */
export function KomovaOnboardingDialog(props: KomovaOnboardingDialogProps): ReactNode {
  const { complete, controller, useModels, useAutomatic, operations, schema, t, renderSlot, track, explicit = false } = props
  const [apiKey, setApiKey] = useState(explicit)
  const automaticOnMount = useAutomatic(value => value)
  const [automatic] = useState(automaticOnMount)
  const state = useModels(snapshot => snapshot)
  const readiness = onboardingReadiness(state)
  const [provider, setProvider] = useState('')
  // A submitted key makes its provider usable before the first model is saved, so the step stays open from here.
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if ((automatic || explicit) && state.status === 'idle') void controller.load()
  }, [controller, state.status, automatic, explicit])

  useEffect(() => {
    if (submitted) return
    if (
      (!automatic && !explicit)
      || (!explicit && readiness.kind === 'provider-ready')
      || readiness.kind === 'unavailable'
    ) complete()
  }, [complete, readiness.kind, explicit, automatic, submitted])

  const finishCredential = useCallback((changed: boolean): void => {
    if (!changed) {
      complete()
      return
    }
    setSaved(true)
    void controller.load()
  }, [complete, controller])

  const onSubmitCredential = useCallback((): void => {
    setSubmitted(true)
    track?.('api_key_save_click', {})
  }, [track])
  const chooseProvider = useCallback((event: ChangeEvent<HTMLSelectElement>): void => { setProvider(event.target.value) }, [])

  if (!automatic && !explicit) return null
  if (saved) return <FirstModelStep provider={provider} operations={operations} t={t} complete={complete} />

  if (!submitted) switch (readiness.kind) {
    case 'loading':
    case 'unavailable':
      return null
    case 'provider-ready':
      if (!explicit) return null
      break
    case 'credential-missing':
      break
    /* v8 ignore next -- every current readiness variant is handled above */
    default:
      return assertNever(readiness)
  }

  const choices = onboardingChoices(state)
  const row = choices.find(candidate => candidate.entry.provider === provider)
  const namespace = row === undefined ? undefined : state.namespaces.get(row.entry.settingsNs)

  const editor = (
    <OnboardingModal title={t('onboardingTitle')}>
      <p className={styles.description}>{t('onboardingDescription')}</p>
      <div className={styles.editor}>
        <div className={fields['field']}>
          <span className={fields['fieldLabel']}>{t('provider')}</span>
          <select
            className={`${fields['input']} ${fields['selectInput']}`}
            value={provider}
            aria-label={t('provider')}
            onChange={chooseProvider}
          >
            <option value="" disabled>{t('onboardingProviderPlaceholder')}</option>
            {choices.map(({ entry }) => (
              <option key={entry.provider} value={entry.provider}>{entry.displayName}</option>
            ))}
          </select>
        </div>
        {row === undefined || namespace === undefined
          ? (
            <EditorFooter
              t={t}
              busy={false}
              submitDisabled
              submitLabelKey="onboardingSave"
              submitBusyLabelKey="onboardingSaving"
              cancelLabelKey="onboardingLater"
              onCancel={complete}
              onSubmit={complete}
            />
          )
          : (
            <ProviderEditor
              key={row.entry.provider}
              provider={row.entry.provider}
              displayName={row.entry.displayName}
              namespace={namespace}
              adapterNs={row.adapterNs}
              schema={schema}
              settingsPath={row.entry.settingsPath}
              operations={operations}
              t={t}
              readOnly={false}
              hideTitle
              credentialOnly
              onSubmitCredential={onSubmitCredential}
              credentialRequired
              autoFocusCredential
              cancelLabelKey="onboardingLater"
              submitLabelKey="onboardingSave"
              submitBusyLabelKey="onboardingSaving"
              onClose={finishCredential}
            />
          )}
      </div>
    </OnboardingModal>
  )
  return apiKey ? editor : renderSlot('settings.models.sign-in', { complete, useApiKey: () => { setApiKey(true) } }, { fallback: editor })
}
