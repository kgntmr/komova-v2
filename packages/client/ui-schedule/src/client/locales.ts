/**
 * `schedule.catalog` namespace dictionaries: the Session header catalog and the
 * Sidebar row mark with its hover-card task section.
 */
import { frequencyEn } from './frequency-locales.ts'

/** Dictionary namespace owned by this plugin. */
export const NS = 'schedule.catalog'

/** English dictionary, key-identical to the Chinese source of truth. */
export const en = {
  'trigger.label': 'Scheduled tasks',
  'list.loading': 'Loading scheduled tasks…',
  'list.error': 'Could not load scheduled tasks.',
  'list.retry': 'Retry',
  'delete.action': 'Delete',
  'delete.pending': 'Deleting…',
  'delete.label': 'Delete scheduled task: {title}',
  'list.open': 'Open scheduled task details: {title}',
  'trigger.one': '{count} scheduled task',
  'trigger.other': '{count} scheduled tasks',
  'list.aria': 'Enabled scheduled tasks',
  'list.nextRun': 'Next run',
  'frequency.once': 'Once',
  'frequency.every': 'Every {value} {unit}',
  ...frequencyEn,
  'mark.aria': '{count} scheduled tasks',
  'hover.more': '{count} more',
} satisfies Record<string, string>

/** Key domain of the Schedule catalog namespace. */
export type ScheduleCatalogKey = keyof typeof en
