/** `subagent` namespace dictionaries. */

/** Dictionary namespace owned by this plugin. */
export const NS = 'subagent'

/** English dictionary, key-identical to the Chinese source of truth. */
export const en = {
  'section.title': 'Agents',
  'duration.seconds': '{seconds}s',
  'duration.minutes': '{minutes}m {seconds}s',
  'duration.hours': '{hours}h {minutes}m {seconds}s',
  'duration.days': '{days}d',
  'duration.daysHours': '{days}d {hours}h',
  'duration.months': '~{months}mo',
  'duration.monthsDays': '~{months}mo {days}d',
  'duration.years': '~{years}y',
  'duration.yearsMonths': '~{years}y {months}mo',
  'duration.exactDays': '{days}d {hours}h {minutes}m {seconds}s',
  'tokens.thousand': '{value}K',
  'tokens.million': '{value}M',
  'tokens.total': '{value} tok',
  'hover.name': 'Name: {name}',
  'hover.from': 'From: {path}',
  'loading.label': 'Loading agents…',
  'load.idle': 'Agents not loaded',
  'load.error': 'Unable to load agents',
  'retry': 'Retry',
  'mode.external': 'External task',
  'mode.oneShot': 'one-shot',
  'mode.continuable': 'continuable',
  'mode.unknown': 'unknown mode',
  'readonly.unknown.body': 'Read the agent conversation to determine whether it can be continued.',
  'activity.running': 'running',
  'activity.completed': 'completed',
  'activity.inactive': 'not running',
  'branch.collapse': 'Collapse {label} descendants',
  'branch.expand': 'Expand {label} descendants',
  'switcher.aria': 'Switch agent: {title}',
  'tree.aria': 'Agent conversations',
  'open.sidebar': 'Open in sidebar',
  'open.sidebar.aria': 'Open {label} in sidebar',
  'sidebar.chat': 'Chat',
  'readonly.oneShot.title': 'One-shot agent record',
  'readonly.title': 'This agent is read-only for now',
  'readonly.oneShot.body': 'One-shot tasks do not accept follow-ups; review the full record of the work here.',
} satisfies Record<string, string>

/** Key domain of the `subagent` namespace (English is the source of truth). */
export type SubagentKey = keyof typeof en
