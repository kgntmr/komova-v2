/** Shared names for the desktop Platform bridge. */
/** Private desktop channels; the Platform renderer receives bootstrap and locale updates. */
export const PLATFORM_IPC = {
  bootstrap: 'kmv-platform:bootstrap',
  localeChanged: 'kmv-platform:locale-changed',
  open: 'kmv-platform:open',
  bounds: 'kmv-platform:bounds',
  close: 'kmv-platform:close',
} as const

/** Resolved Platform language; Desktop resolves the system preference before sending it. */
export type PlatformLocale = 'en_US' | 'zh_CN'
