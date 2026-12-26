/** `reference` dictionaries for the unified `@` source and inline file navigation. */

import type {} from '@komova/kmv-client-ui-slots/client'

/** Dictionary namespace owned by this plugin. */
export const NS = 'reference'

/** The reference namespace key union. */
export type ReferenceKey = keyof typeof en

declare module '@komova/kmv-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Reference menu and per-file navigation feedback. */
    reference: ReferenceKey
  }
}

/** English dictionary (the key-set source of truth). */
export const en = {
  'menu.addToChat': 'Add to chat',
  'menu.addToChatFailed': 'Couldn’t add file. Return to the chat and try again.',
  'drop.reference': 'Reference this conversation',
  'drop.referenceFailed': 'Couldn’t reference this conversation. Try again.',
  'section.files': 'Files & folders',
  'section.subagents': 'Agents',
  'section.sessions': 'Conversations',
  'candidate.noCwd': '(no cwd)',
  'crumb.root': 'Workspace',
  'fileOpen.title': 'Couldn’t open file',
  'fileOpen.failed': 'Couldn’t open “{path}”. Try again or close this message.',
  'fileOpen.close': 'Close',
  'fileOpen.retry': 'Retry',
  'time.now': 'now',
  'time.minutes': '{n}min',
  'time.hours': '{n}h',
  'time.days': '{n}d',
  'time.months': '{n}mo',
  'time.years': '{n}y',
} satisfies Record<string, string>
