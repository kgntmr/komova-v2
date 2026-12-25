/** Dependency-free IPC names shared with the sandboxed mandatory-update preload. */
export const MANDATORY_IPC = {
  status: 'kmv-desktop:mandatory-status', state: 'kmv-desktop:mandatory-state', action: 'kmv-desktop:mandatory-action',
} as const
