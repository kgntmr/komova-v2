/** The bundle package names the kmv installation selects, offers, installs on demand, or retires. */

/** Installation-owned defaults used when a shipped profile is first opened. */
export interface ProfileTemplate {
  /** Ordered bundle layer list. */
  bundles: readonly string[]
}

/** The shipped profile templates auto-initialized on first use, by name. */
export const PROFILE_TEMPLATES = {
  acp: {
    bundles: ['@komova/kmv-base', '@komova/kmv-acp-app'],
  },
  web: {
    bundles: ['@komova/kmv-base', '@komova/kmv-web-app'],
  },
  headless: {
    bundles: ['@komova/kmv-base', '@komova/kmv-headless'],
  },
  sdk: {
    bundles: ['@komova/kmv-base', '@komova/kmv-sdk-app'],
  },
  'sdk-preset': {
    bundles: ['@komova/kmv-base', '@komova/kmv-sdk-app', '@komova/kmv-sdk-preset'],
  },
  'sdk-minimal': {
    bundles: ['@komova/kmv-sdk-minimal'],
  },
  'cua-mcp': {
    bundles: ['@komova/kmv-cua-mcp'],
  },
} as const satisfies Record<string, ProfileTemplate>

/**
 * Installation-owned bundle tuples that an earlier release wrote into a shipped profile; app-boot replaces an exact
 * match with the {@link PROFILE_TEMPLATES} entry of the same name and leaves every other list untouched.
 */
export const INSTALLATION_OWNED_PROFILE_TUPLES: Readonly<Record<string, readonly string[]>> = {
  headless: ['@komova/kmv-base', '@komova/kmv-web-app', '@komova/kmv-headless'],
}

/** Bundles an earlier release shipped and the installation no longer carries; app-boot removes them from profiles. */
export const RETIRED_BUNDLES: ReadonlySet<string> = new Set([
  // The Web composition mounts Schedule itself
  // ([upgrade guide](../../../../docs/upgrade-guide/v0.2.0-rc.2/schedule-bundle-retired/guide.md)).
  '@komova/kmv-experimental-schedule-bundle',
  '@komova/kmv-experimental-agent-team-profile',
  '@komova/kmv-experimental-ralph-bundle',
  // The Web composition mounts personalized recommendations itself
  // ([upgrade guide](../../../../docs/upgrade-guide/v0.2.2-rc.5/personalized-recommendations-bundle-retired/guide.md)).
  '@komova/kmv-personalized-recommendations',
  // The Web composition mounts the DeepSeek chat import row itself; the package stays installed as its plugin
  // ([upgrade guide](../../../../docs/upgrade-guide/v0.2.3-alpha.4/deepseek-chat-import-bundle-retired/guide.md)).
  '@komova/kmv-deepseek-chat-import',
])

/** The bundle list a `kmv plugin` init uses for a name with no shipped template. */
export const DEFAULT_PROFILE_BUNDLES: readonly string[] = ['@komova/kmv-base']

/**
 * The bundles the kmv installation ships for a person to switch on: each a
 * runtime dependency of the installation that declares `kmv.bundle.patch`,
 * an `icon`, and `./locale/*.json` display metadata, selected by no shipped
 * template, and offered switched off by the plugin manager when listed
 * ([rationale](../../../../.agents/notes/archived/process/2026-09-15-shipped-optional-bundles.md),
 * [admission](../../../../.agents/notes/implemented/architecture/2026-09-21-experimental-capabilities-as-optional-bundles.md)).
 */
export const OPTIONAL_BUNDLES = [
  '@komova/kmv-timeline',
  '@komova/kmv-office-frame-forwarding-bundle',
  '@komova/kmv-experimental-session-search',
  '@komova/kmv-experimental-terminal-bundle',
  '@komova/kmv-experimental-badge-skill-bundle',
  '@komova/kmv-experimental-session-titles-bundle',
  '@komova/kmv-experimental-voice-input-bundle',
  '@komova/kmv-read-aloud-bundle',
  '@komova/kmv-experimental-cot-translation-bundle',
  '@komova/kmv-experimental-auto-review',
  '@komova/kmv-experimental-inspector-profile',
  '@komova/kmv-experimental-liveshare',
  '@komova/kmv-experimental-plugin-market-bundle',
  '@komova/kmv-experimental-tool-worktree',
  '@komova/kmv-experimental-forge-bundle',
  '@komova/kmv-session-auto-resume',
  '@komova/kmv-client-ui-connectors',
  '@komova/kmv-client-ui-exec-host',
] as const satisfies readonly string[]

/** Public Komova release members available through the ordinary on-demand bundle installer. */
export const ON_DEMAND_BUNDLES = [
  '@komova/kmv-subagent-claude-code',
  '@komova/kmv-subagent-codex',
] as const satisfies readonly string[]

/**
 * The official connector bundles: public Komova release members published at the Komova version and installed separately.
 * The installation does not ship them, and the plugin manager does not list one until a profile installs it.
 * `OFFICIAL_CONNECTOR_CATALOG` embeds their metadata in this order.
 */
export const CONNECTOR_BUNDLES = [
  '@komova/kmv-feishu',
  '@komova/kmv-wecom',
  '@komova/kmv-dingtalk',
  '@komova/kmv-tencent-meeting',
  '@komova/kmv-notion',
  '@komova/kmv-tencent-docs',
  '@komova/kmv-linear',
] as const satisfies readonly string[]
