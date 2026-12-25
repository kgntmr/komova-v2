/** English file drag failure copy. */
export const en = { failed: 'Drag failed. Try again.' } satisfies Record<string, string>

declare module '@komova/kmv-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** File transfer failure feedback. */
    fileDrag: keyof typeof en
  }
}
