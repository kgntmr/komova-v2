/** Explain why retained debugging packages cannot enter either publication environment. */

/**
 * Return rebuilding instructions for debugging packages.
 * @param {string} qualification Recorded package qualification.
 * @returns {string | undefined} Diagnostic, or undefined for a non-debugging qualification.
 */
export function desktopPublishQualificationError(qualification) {
  const remedy = qualification === 'unsigned'
    ? 'This package is unsigned. Run the Windows packaging again with signing=signed. '
    : qualification === 'unnotarized'
      ? 'This package is unnotarized. Run the macOS packaging again without skipping notarization, and complete notarization and stapling. '
      : undefined
  return remedy && `desktop publish: ${remedy}The current build is for internal debugging only: it cannot be published to test or production or used for automatic updates. After packaging succeeds, publish with the new run ID / attempt; running this publish job again has no effect.`
}
