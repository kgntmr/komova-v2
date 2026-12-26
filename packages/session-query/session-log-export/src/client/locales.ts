/** Locale namespace owned by Session export browser feedback. */
export const NS = 'session-log-download'

/** English Session export strings. */
export const en = {
  'menu.copyMarkdown': 'Copy conversation as Markdown',
  'menu.download': 'Download conversation log',
  'menu.feedback': 'Feedback',
  'toast.copied': 'Conversation copied as Markdown.',
  'toast.preparationFailed': 'Could not read the conversation for copying. Try again.',
  'toast.clipboardFailed': 'Could not write to the clipboard. Check clipboard permission and try again.',
  'dialog.session': 'Conversation: {sessionId}',
  'dialog.preparingTitle': 'Exporting conversation',
  'dialog.preparingDescription': 'Preparing a ZIP containing the selected conversation, its agent conversations, and attachments.',
  'dialog.successTitle': 'Conversation download started',
  'dialog.successDescription': 'The browser is downloading the conversation ZIP.',
  'dialog.errorTitle': 'Conversation export failed',
  'dialog.close': 'Close',
  'dialog.commandFailed': 'Could not start the conversation export.',
} satisfies Record<string, string>

/** Stable locale keys consumed by the shared modal. */
export type SessionLogDownloadKey = keyof typeof en
