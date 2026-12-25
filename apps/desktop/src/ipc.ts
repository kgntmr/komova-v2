import type { DesktopFileActions } from '@komova/kmv-client-ui-file-actions/types'
/** Typed preload operations exposed only by the Electron shell. */

export type { DesktopChannelState, DesktopChannelChangeResult } from '@komova/kmv-client-ui-settings-general/types'
import type { DesktopChannelBridge, DesktopChannelState } from '@komova/kmv-client-ui-settings-general/types'
import type { DesktopKeyboardApi, DesktopShortcutsApi } from '@komova/kmv-client-shortcuts/protocol'
import type { IpcMainInvokeEvent } from 'electron'
import type { DesktopBrowserBridge } from '@komova/kmv-client-ui-sidebar-browser/types'
import type { DesktopFileDrag } from '@komova/kmv-util-file-drag'
import type { SharedTextureClientExport } from '@komova/kmv-shared-texture/types'

/** IPC channel names kept private to the desktop application bundle. */
export const DESKTOP_IPC = {
  fileSave: 'kmv-desktop:file-save',
  clipboardImageRead: 'kmv-desktop:clipboard-image-read',
  shortcutsInput: 'kmv-desktop:shortcuts-input',
  shortcutsCloseWindow: 'kmv-desktop:shortcuts-close-window',
  shortcutsGet: 'kmv-desktop:shortcuts-get',
  shortcutsEdit: 'kmv-desktop:shortcuts-edit',
  shortcutsChanged: 'kmv-desktop:shortcuts-changed',
  shortcutsRecording: 'kmv-desktop:shortcuts-recording',
  boot: 'kmv-desktop:boot',
  enterWorkspace: 'kmv-desktop:enter-workspace',
  onboardingActive: 'kmv-desktop:onboarding-active',
  onboardingApiKey: 'kmv-desktop:onboarding-api-key',
  bootFailed: 'kmv-desktop:boot-failed',
  browserAcquire: 'kmv-desktop:browser-acquire',
  browserRelease: 'kmv-desktop:browser-release',
  browserOpenRequested: 'kmv-desktop:browser-open-requested',
  directoryPick: 'kmv-desktop:directory-pick',
  fileDragPrepare: 'kmv-desktop:file-drag-prepare',
  fileDragCancel: 'kmv-desktop:file-drag-cancel',
  fileDragStart: 'kmv-desktop:file-drag-start',
  fileDragRelease: 'kmv-desktop:file-drag-release',
  deviceInfo: 'kmv-desktop:device-info',
  localeBootstrap: 'kmv-desktop:locale-bootstrap',
  localeChanged: 'kmv-desktop:locale-changed',
  updatesChannelGet: 'kmv-desktop:updates-channel-get',
  updatesChannelSet: 'kmv-desktop:updates-channel-set',
  updatesChannelUnlock: 'kmv-desktop:updates-channel-unlock',
  updatesChannelChanged: 'kmv-desktop:updates-channel-changed',
  updatesStatus: 'kmv-desktop:updates-status',
  updatesOpen: 'kmv-desktop:updates-open',
  updatesPresentation: 'kmv-desktop:updates-presentation',
  nativeThemeSet: 'kmv-desktop:native-theme-set',
  windowFullscreen: 'kmv-desktop:window-fullscreen',
  windowsAppearance: 'kmv-desktop:windows-appearance',
  linuxMaximized: 'kmv-desktop:linux-maximized',
  linuxCaption: 'kmv-desktop:linux-caption',
  windowsMenu: 'kmv-desktop:windows-menu',
  terminalSelectAll: 'kmv-desktop:terminal-select-all',
  sharedTexture: 'kmv-desktop:shared-texture',
  sharedTextureImported: 'kmv-desktop:shared-texture-imported',
  sharedTextureReleased: 'kmv-desktop:shared-texture-released',
} as const

/** Desktop release update state rendered by desktop-owned UI. */
export type DesktopUpdatePreparationFailureKind = 'stop-failed' | 'tasks-unavailable' | 'fullscreen-timeout'

export interface DesktopUpdateState {
  readonly phase: 'idle' | 'checking' | 'available' | 'downloading' | 'verifying' | 'installing' | 'ready' | 'error'
  readonly version?: string
  readonly message?: string
  /** Main-owned diagnostics without subprocess output or credentials; hidden until expanded. */
  readonly technicalDetails?: string
  readonly percent?: number
  readonly failedOperation?: 'check' | 'download' | 'install' | 'configuration'
  /** Main-owned preparation cause; UI wording is selected by the active locale. */
  readonly preparationFailure?: DesktopUpdatePreparationFailureKind
  /** Current filesystem failure, independent of previous cache cleanup attempts. */
  readonly downloadFailure?: 'space' | 'permission' | 'busy'
}

/** Classified failure copy selected by the Web locale without exposing raw updater diagnostics. */
export type DesktopUpdateFailureKind =
  | 'configuration'
  | 'check'
  | 'check-network'
  | 'download'
  | 'download-network'
  | 'download-space'
  | 'download-permission'
  | 'download-busy'
  | 'install'
  | 'install-network'
  | 'stop-failed'
  | 'tasks-unavailable'
  | 'fullscreen-timeout'

/** Semantic status content; actions open main-process confirmation dialogs only. */
export interface DesktopUpdatePresentation {
  readonly phase: DesktopUpdateState['phase']
  readonly version?: string
  readonly percent?: number
  readonly failure?: DesktopUpdateFailureKind
  readonly configurationError?: DesktopChannelState['error']
}

/** Product documents cannot supply update versions, package URLs, or installation authorization. */
export interface KmvDesktopProductApi {
  readonly fileActions: DesktopFileActions
  readonly protocolVersion: 1
  readonly browser: DesktopBrowserBridge
  readonly fileDrag: DesktopFileDrag
  readonly keyboard: DesktopKeyboardApi
  readonly shortcuts: DesktopShortcutsApi
  /**
   * Local machine description for the feedback questionnaire.
   * @returns `name=value` fields separated by `; `, with no hostname, user name, or serial number.
   */
  deviceInfo(): Promise<string>
  /**
   * Textures the Desktop Host presents in this window; see {@link SharedTextureClientExport}. Desktop-internal: frame
   * forwarding consumes it for the document's whole life, so plugins use frame forwarding instead.
   */
  readonly textures: SharedTextureClientExport
  readonly updates: {
    readonly channels: DesktopChannelBridge
    status(): Promise<DesktopUpdatePresentation>
    open(): Promise<void>
    subscribe(listener: (state: DesktopUpdatePresentation) => void): () => void
  }
}

/** Scheme of Desktop-owned application documents. */
export const SCHEME = 'kmv-app'

/**
 * Reject IPC outside the allowed Desktop document origins.
 * @param event - IPC caller whose frame URL supplies the origin.
 * @param hostnames - Desktop document hosts allowed for this operation.
 */
export function assertDesktopSender(event: IpcMainInvokeEvent, hostnames: readonly string[]): void {
  const senderFrame = event.senderFrame
  if (senderFrame === null) throw new Error('kmv desktop: rejected IPC without a sender frame')
  const url = new URL(senderFrame.url)
  if (url.protocol !== `${SCHEME}:` || !hostnames.includes(url.hostname)) {
    throw new Error('kmv desktop: rejected IPC from an unowned renderer')
  }
}
