/** `sessionAutoResume` namespace dictionaries for the Session recovery card. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'sessionAutoResume'

/** The namespace key union. */
export type SessionAutoResumeKey = keyof typeof en

/** English dictionary (the key-set source of truth). */
export const en = {
  'panel.label': 'Conversation recovery',
  'ask.heading.one': '{count} conversation was interrupted by a restart',
  'ask.heading.other': '{count} conversations were interrupted by a restart',
  'ask.hint.settled': 'The model in each continued conversation is told about the restart.',
  'ask.hint.unsettled': 'The app quit soon after it last started, so conversations were not continued automatically. Choose which to continue.',
  'ask.resume': 'Continue selected ({count})',
  'ask.selectAll': 'Select all',
  'ask.bulkHint': 'With this many conversations, you can only continue all or none.',
  'ask.resumeAll': 'Continue all',
  'ask.dismiss': 'Don\'t continue',
  'progress.running': 'Continuing conversations {done}/{total}',
  'progress.done.one': 'Continued {count} conversation',
  'progress.done.other': 'Continued {count} conversations',
  'progress.partial': '{resumed} of {total} conversations continued, {failed} failed',
  'progress.close': 'Close',
  'earlier.title': 'Restart at {time}',
  'status.queued': 'Waiting',
  'status.resuming': 'Continuing',
  'status.resumed': 'Continued',
  'status.failed': 'Failed',
  'failure.session/agent-busy': 'The conversation is busy. Try continuing it later.',
  'failure.session/writer-held': 'Another instance of the app is using this conversation.',
  'failure.SESSION_AUTO_RESUME_UNFLUSHED': 'The continuation message may not have been saved.',
  'failure.other': 'Could not continue: {message}',
  'session.untitled': 'Untitled conversation',
  'session.open': 'Open conversation: {title}',
} satisfies Record<string, string>
