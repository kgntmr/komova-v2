/** Display names and selectable model metadata shared by chat and settings. */
import type { ModelProviderGroup } from '@komova/kmv-api-settings-controller/types'

/**
 * Group models for a picker without dropping provider-advertised effort choices.
 * @param groups - Host catalog with each model's advertised reasoning levels.
 * @param accountName - Localized account label in the current UI language.
 * @returns The signed-in account first, then every provider by name; each model keeps its effort order.
 */
export function pickerGroups(groups: readonly ModelProviderGroup[], accountName: string): ModelProviderGroup[] {
  const account = (group: ModelProviderGroup) => Number(group.id === 'komova-account')
  return groups.toSorted((a, b) => account(b) - account(a) || a.name.localeCompare(b.name))
    .map(group => group.id === 'komova-account' ? { ...group, name: accountName } : group)
}
