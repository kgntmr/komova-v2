/** The package names the plugin manager protects, hides, orders, or marks experimental. */

/**
 * Plugin packages the plugin manager refuses to disable or remove, because management itself needs them; a bundle that
 * contains one is read-only as well. Removing a name drops only this `management-required` refusal; the manager's own
 * entry, installation-carried bundles, and unaddressable rows stay protected by their own rules.
 */
export const PROTECTED_PLUGINS: ReadonlySet<string> = new Set([
  '@komova/kmv-plugin-manager', '@komova/cordis-plugin-loader',
  '@komova/cordis-plugin-include', '@komova/kmv-api-gateway',
  '@komova/kmv-host-webserver', '@komova/kmv-client-modules',
  '@komova/kmv-client-ui-plugin-manager',
  '@komova/kmv-host-plugin-inventory', '@komova/kmv-typert-registry',
  '@komova/kmv-api-remotes', '@komova/kmv-api-remote-access',
  '@komova/cordis-plugin-timer', '@komova/kmv-client-connection',
  '@komova/kmv-host-frontend-static', '@komova/kmv-tools',
  '@komova/kmv-hmr',
])

/**
 * Built-in profile bundles, the standalone worktree tool, and the execution host option,
 * which have no plugin manager page, also while enabled. Their Host availability and activation stay intact, so a deployment's
 * configuration still enables them.
 */
export const HIDDEN_BUNDLES: ReadonlySet<string> = new Set([
  '@komova/kmv-base',
  '@komova/kmv-web-app',
  '@komova/kmv-desktop-host',
  '@komova/kmv-headless',
  '@komova/kmv-sdk-app',
  '@komova/kmv-sdk-preset',
  '@komova/kmv-acp-app',
  '@komova/kmv-sdk-minimal',
  '@komova/kmv-cua-mcp',
  '@komova/kmv-experimental-tool-worktree',
  '@komova/kmv-client-ui-exec-host',
])

/** Bundles whose plugin manager cards and details require the Desktop renderer. */
export const DESKTOP_ONLY_BUNDLES: ReadonlySet<string> = new Set([
  '@komova/kmv-office-frame-forwarding-bundle',
])

/**
 * The optional bundles the plugin manager's main and More lists rank first, in this order. {@link MORE_BUNDLES}, not
 * this list, decides whether a bundle appears on the main list.
 */
export const EXTENSION_BUNDLES: readonly string[] = [
  '@komova/kmv-experimental-voice-input-bundle',
  '@komova/kmv-read-aloud-bundle',
  '@komova/kmv-experimental-plugin-market-bundle',
  '@komova/kmv-experimental-auto-review',
]

/**
 * The optional bundles the plugin manager's main list leaves out until the profile enables them; its More list,
 * which includes every eligible bundle, ranks them last in this order.
 */
export const MORE_BUNDLES: readonly string[] = [
  '@komova/kmv-experimental-inspector-profile',
  '@komova/kmv-timeline',
  '@komova/kmv-experimental-terminal-bundle',
  '@komova/kmv-experimental-cot-translation-bundle',
  '@komova/kmv-experimental-session-search',
  '@komova/kmv-experimental-session-titles-bundle',
  '@komova/kmv-experimental-badge-skill-bundle',
  '@komova/kmv-office-frame-forwarding-bundle',
  '@komova/kmv-session-auto-resume',
  '@komova/kmv-subagent-codex',
  '@komova/kmv-subagent-claude-code',
]

/** Official bundles the plugin manager marks with the Experimental badge. */
export const EXPERIMENTAL_BUNDLES: ReadonlySet<string> = new Set([
  '@komova/kmv-timeline',
  '@komova/kmv-experimental-terminal-bundle',
  '@komova/kmv-experimental-voice-input-bundle',
  '@komova/kmv-read-aloud-bundle',
  '@komova/kmv-experimental-auto-review',
  '@komova/kmv-experimental-inspector-profile',
  '@komova/kmv-experimental-forge-bundle',
  '@komova/kmv-experimental-tool-worktree',
  '@komova/kmv-experimental-cot-translation-bundle',
  '@komova/kmv-experimental-session-search',
  '@komova/kmv-experimental-session-titles-bundle',
  '@komova/kmv-experimental-badge-skill-bundle',
  '@komova/kmv-experimental-plugin-market-bundle',
  '@komova/kmv-experimental-liveshare',
  '@komova/kmv-session-auto-resume',
  '@komova/kmv-client-ui-connectors',
  '@komova/kmv-client-ui-exec-host',
  '@komova/kmv-office-frame-forwarding-bundle',
])
