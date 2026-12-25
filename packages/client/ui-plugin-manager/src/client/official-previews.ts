/**
 * Synchronous official plugin hero-preview lookup backed by the build-time scan of
 * `<package>/docs/preview.svg`.
 */

/** Which convention preview files an official package ships under its `docs/` directory. */
export interface OfficialPreviewEntry {
  /** Whether `<package>/docs/preview.svg` exists. */
  readonly default?: true
}

/** Map of official package names to their available convention preview files. */
export type OfficialPreviewMap = Readonly<Record<string, OfficialPreviewEntry>>

declare const __KMV_OFFICIAL_PREVIEWS__: OfficialPreviewMap | undefined

/** Virtual document base passed to the Host detail-file route so `preview*.svg` resolves under `docs/`. */
export const OFFICIAL_PREVIEW_DOCUMENT = ['docs', 'DETAIL.md'].join('/')

/**
 * Read the build-time generated official preview index, or an empty map on the unbundled source plane.
 * @returns the available official preview map.
 */
export function bundledOfficialPreviews(): OfficialPreviewMap {
  return typeof __KMV_OFFICIAL_PREVIEWS__ !== 'undefined' ? __KMV_OFFICIAL_PREVIEWS__ : {}
}

/**
 * Pick the convention preview filename for an official package.
 * @param packageName - exact npm package name of an official bundle.
 * @param previews - official preview map; defaults to the build-time scanned index.
 * @returns `'preview.svg'`, or `undefined` when the package ships none.
 */
export function officialPreviewFile(
  packageName: string,
  previews: OfficialPreviewMap = bundledOfficialPreviews(),
): 'preview.svg' | undefined {
  return previews[packageName]?.default ? 'preview.svg' : undefined
}
