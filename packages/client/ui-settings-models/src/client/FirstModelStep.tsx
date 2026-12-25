/**
 * Last part of the first-run provider step: the new provider's models, and which one new chats start with.
 * The saved default names a provider of its own, so without this choice the first chat could address one without a key.
 */
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { EditorFooter } from './EditorFooter.tsx'
import type { ModelsOperations, StartingModels } from './operations.ts'
import type { en } from './locales.ts'
import { OnboardingModal } from './OnboardingModal.tsx'
import styles from './KomovaOnboardingDialog.module.css'
import fields from './ModelsSection.module.css'

/** Props of {@link FirstModelStep}. */
export interface FirstModelStepProps {
  /** Provider whose key was just saved. */
  provider: string
  /** Host reads and writes of the Models page. */
  operations: Pick<ModelsOperations, 'startingModels' | 'saveDefaultModel'>
  /** Feature copy. */
  t: (key: keyof typeof en) => string
  /** End the onboarding step. */
  complete: () => void
}

/**
 * Offer the provider's models and save the chosen one as the default.
 * @param props - saved provider, Host operations and copy.
 * @returns the modal shown until a model is saved or the user leaves the choice for later.
 */
export function FirstModelStep({ provider, operations, t, complete }: FirstModelStepProps): ReactNode {
  const [answer, setAnswer] = useState<StartingModels>()
  const [model, setModel] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string>()

  useEffect(() => {
    let current = true
    void operations.startingModels(provider).then((next) => {
      if (!current) return
      setAnswer(next)
      if (next.kind === 'listed') setModel(next.selected)
    })
    return () => { current = false }
  }, [operations, provider])

  const save = useCallback((): void => {
    setBusy(true)
    setFailure(undefined)
    void operations.saveDefaultModel(provider, model).then((refusal) => {
      setBusy(false)
      if (refusal === undefined) complete()
      else setFailure(refusal)
    })
  }, [complete, model, operations, provider])
  const choose = useCallback((event: ChangeEvent<HTMLSelectElement>): void => { setModel(event.target.value) }, [])

  const listed = answer?.kind === 'listed' ? answer.models : []
  const message = failure ?? (answer?.kind === 'unavailable' ? answer.message ?? t('onboardingModelsEmpty') : undefined)
  return (
    <OnboardingModal title={t('onboardingModelTitle')} focusTitle>
      <p className={styles.description}>{t('onboardingModelDescription')}</p>
      <div className={styles.editor}>
        <div className={fields['field']}>
          <span className={fields['fieldLabel']}>{t('model')}</span>
          <select
            className={`${fields['input']} ${fields['selectInput']}`}
            value={model}
            aria-label={t('model')}
            disabled={busy || listed.length === 0}
            onChange={choose}
          >
            {listed.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </div>
        <EditorFooter
          t={t}
          busy={busy}
          submitDisabled={busy || model === ''}
          submitLabelKey="onboardingStart"
          submitBusyLabelKey="onboardingSaving"
          cancelLabelKey="onboardingLater"
          onCancel={complete}
          onSubmit={save}
        >
          {message === undefined ? null : <p className={fields['error']} role="alert">{message}</p>}
        </EditorFooter>
      </div>
    </OnboardingModal>
  )
}
