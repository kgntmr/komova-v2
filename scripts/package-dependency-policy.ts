/** Explicit exceptions and Host packages for the published dependency policy. */

/** Packages treated as Client/Host packages without declaring `kmv.client`. */
const CLIENT_FACE_INCLUDE: readonly string[] = []

/** Packages exempted from automatic Client/Host treatment despite declaring `kmv.client`. */
const CLIENT_FACE_EXCLUDE: readonly string[] = [
  '@komova/kmv-api-session-controller',
  '@komova/kmv-api-workspace-controller',
]

/** Host-only packages whose peer relays are deliberately flattened. */
const HOST_DEPENDENCY_PACKAGES: readonly string[] = [
  '@komova/kmv-llm',
  '@komova/kmv-session',
  '@komova/kmv-session-store',
]

/** Required peers whose Host imports are type-only: Cordis services, and packages whose types a published declaration exposes. */
const REQUIRED_SERVICE_PEERS = {
  '@komova/kmv-api-terminal-controller': ['@komova/kmv-subprocess'],
  // Not a service: the published Session event types are built from kmv-llm message types, which must resolve
  // wherever kmv-session is installed.
  '@komova/kmv-session': ['@komova/kmv-llm'],
  // The published Session construction signatures name Session data types, which must resolve wherever
  // session-store is installed.
  '@komova/kmv-session-store': ['@komova/kmv-session-data'],
} as const satisfies Readonly<Record<string, readonly string[]>>

/** Development-only package relationships not represented by source imports. */
const CONFIGURATION_ONLY_DEV_DEPENDENCIES = {
  '@komova/kmv-client-locale': ['@komova/kmv-api-remotes'],
  '@komova/kmv-client-ui-conversation': [
    '@komova/kmv-api-remotes',
    '@komova/kmv-client-ui-workspace',
  ],
  '@komova/kmv-client-ui-model-selection': ['@komova/kmv-client-ui-input-trigger'],
  '@komova/kmv-client-ui-sidebar': ['@komova/kmv-client-ui-workspace'],
  '@komova/kmv-client-ui-subagent': ['@komova/kmv-client-ui-input-trigger'],
  '@komova/kmv-client-ui-theme': ['@komova/kmv-api-remotes'],
  '@komova/kmv-client-ui-tool': ['@komova/kmv-api-remotes'],
} as const satisfies Readonly<Record<string, readonly string[]>>

/**
 * Host imports each package's build inlines into its published library. Neither npm consumers nor the
 * Python runtime deploy resolve them from node_modules, so they stay in devDependencies; an entry
 * presumes the package's tsdown configuration keeps inlining it.
 */
const BUNDLED_HOST_IMPORTS = {
  '@komova/kmv-experimental-liveshare': [
    'mdast-util-from-markdown',
    'mdast-util-gfm',
    'mdast-util-math',
    'micromark-extension-gfm',
    'micromark-extension-math',
  ],
} as const satisfies Readonly<Record<string, readonly string[]>>

/** Workspace packages whose complete runtime surface is safe across duplicate installations. */
const DUPLICATE_SAFE_PACKAGES: readonly string[] = [
  '@komova/kmv-brand',
  '@komova/kmv-lazy-require',
  '@komova/kmv-typert-protocol',
  '@komova/kmv-util-code-language',
  '@komova/kmv-util-crypto',
  '@komova/kmv-util-text-search',
  '@komova/kmv-util-values',
]

/**
 * Runtime exports whose values remain valid when npm installs another package copy.
 * New entries are forbidden by default. Automated agents must not add an
 * exception; every addition requires explicit human review and a dedicated,
 * prominent heading in the pull request description.
 */
const SAFE_HOST_DEPENDENCY_EXPORTS = {
  '@komova/kmv-atomic-write': ['withFileLock', 'writeFileAtomic'],
  '@komova/kmv-deque': ['Deque'],
  // Pure rendering of the caller's own value; no shared class identity or module state.
  '@komova/kmv-error': ['errorMessage'],
  // Each consumer defines its own file operations over its own registry instance; nothing shares identity.
  '@komova/kmv-fs-exec-host': ['ExecHostFiles'],
  // Builds a dispatcher from the resolved proxy policy; the caller owns and closes it.
  '@komova/kmv-http-proxy': ['createRouteDispatcher'],
  // Stateless host metadata reads over node:os and fixed system commands; each call owns its child processes.
  '@komova/kmv-host-environment': ['collectEnvironment'],
  // Only read the caller's Context or make structural calls on the caller's launch snapshot; the fallback creates a
  // plain object on the spot, and neither function checks class identity or keeps module state.
  '@komova/kmv-launch-environment': ['launchEnvironmentOf', 'launchedThroughSsh'],
  // The Liveshare wire codec and identity helpers are stateless functions over caller-owned values.
  '@komova/kmv-experimental-liveshare-protocol': [
    'LIVESHARE_CAPABILITIES', 'LIVESHARE_PROTOCOL_VERSION', 'parseRelayFrame', 'parseShareAccessState',
    'parseTunnelWorkerCommand', 'parseTunnelWorkerEvent', 'rawText', 'sendFrame', 'unsupportedFrameRefusal',
    'viewerRequestFields', 'identityFromKey', 'identityKeyOf',
  ],
  // The shipped profile templates are plain data; a consumer reads their bundle names only.
  '@komova/kmv-official-bundles': ['PROFILE_TEMPLATES'],
  // Messages and assembled blocks are plain data. Each caller owns its assembler.
  '@komova/kmv-llm': ['BlockAssembler', 'callConfigEquals', 'createUserMessage'],
  '@komova/kmv-session-format': ['sessionFormatLogFilename'],
  // A string constant: the error code a kernel read reports for an unregistered state key.
  '@komova/kmv-session-data': ['SESSION_STATE_UNREGISTERED'],
  '@komova/kmv-storage-domain': ['defineDomain'],
  '@komova/kmv-timeout': ['MAX_TIMER_DELAY_MS'],
  // Both operate only on the caller's subprocess service and handle; the module memoizes only the binary path.
  '@komova/kmv-util-ripgrep': ['readRipgrepLines', 'spawnRipgrep'],
  '@komova/schemastery': ['default'],
} as const satisfies HostDependencyExports

/** Runtime exports that require every consumer to resolve the provider's shared peer instance. */
const PEER_REQUIRED_HOST_EXPORTS = {
  // A native group registers its children in the running Loader’s entry tree.
  '@komova/cordis-plugin-loader': ['Group'],
  // Agent notifications must use the installed Agent and scope dispatch implementation.
  '@komova/kmv-agent': ['emitAgentEvent'],
  // Task declarations and selection use the profile's installed auxiliary service.
  '@komova/kmv-auxiliary-model': ['AuxiliaryModel'],
  // File queries and launches use the Host's installed desktop integration.
  '@komova/kmv-native-command': [
    'canOpenNativePath', 'nativeFileManager', 'nativeFileApplications', 'openNativeFileApplication',
    'openNativeAssociatedPath', 'revealNativePath',
  ],
  // Profile settings must match the installed Node provider's configuration schema.
  '@komova/kmv-ptc-runtime-node/configuration': ['resolvePersistentExecution'],
  // CUA mounts the installed provider and shares registry error classes with PTC.
  '@komova/kmv-ptc-runtime-node': ['default'],
  '@komova/kmv-tool-registry-ptc': ['PtcToolRegistry'],
  // CUA checks UserQuestionError and preserves AttachmentError from image admission; longEdgeDimensions is pure
  // arithmetic that rides the same peer.
  '@komova/kmv-attachment': ['admitEncodedImages', 'longEdgeDimensions'],
  '@komova/kmv-user-questions': ['UserQuestionError'],
  // The tool registry and every subclass rely on `instanceof` against one KomovaError class.
  '@komova/kmv-error': ['KomovaError'],
  // The Remote plugin uses the injected credential service; its key helper follows that peer.
  '@komova/kmv-credentials': ['credentialKey'],
  // The two login issuers share the directory's display fields and requested browser hints.
  '@komova/kmv-device-hub/identity': ['newDeviceId', 'readBrowserDeviceDetails', 'BROWSER_DEVICE_HINTS'],
  // The controller shares the installed translator's error identity and provider migration rules.
  '@komova/kmv-experimental-translator': ['default', 'TranslationError'],
  // Stateless; a safe classification would turn the forge panel's forge peer into a dependency.
  '@komova/kmv-experimental-forge': ['changeRequestKey'],
  // `instanceof` checks need the worktree service's own class instance.
  '@komova/kmv-experimental-worktree': ['WorktreeError'],
  // Stateless; the injected WebServer remains a peer. The adaptive directory picker's boot resolution hands only a
  // scalar address text to isLoopbackHost, a pure predicate; it shares no WebServer instance through it.
  '@komova/kmv-host-webserver': ['isLoopbackHost', 'normalizeBindAddress'],
  // A server saved from the Connectors form must match the installed MCP manager's server row schema.
  '@komova/kmv-mcp-manager/server': ['Config'],
  // The IM bot page maps connector failures with `instanceof ImConnectorError`; Status is a stateless constant of the
  // IM core peer the connector already requires.
  '@komova/kmv-im-connector': ['ImConnectorError'],
  '@komova/cordis-plugin-im-core': ['Status'],
  // The forge panel matches ctx.fs failures with `instanceof FsError`.
  '@komova/kmv-fs': ['FsError'],
  '@komova/kmv-scope': ['carrierKeyOf', 'createScope', 'scopeChainOf', 'scopeOf', 'scopeTarget'],
  // The DeepSeek chat importer writes its seed header with the installed Session format version.
  // The side conversation's log offsets follow the installed Session log's event validation.
  // The Session Store declares the definition package as a peer: it checks, folds, and forks logs with the installed copy.
  '@komova/kmv-session': [
    'SESSION_FORMAT_VERSION', 'SessionLogOffset',
    'MESSAGE_PROJECTION_EVENT_TYPES', 'SessionSeq', 'assertSourceEventReferences', 'checkSessionLog',
    'deriveEventMessage', 'needsInheritedSeedMarker', 'validateSessionEventData', 'validateSurfaceMetadata',
  ],
  // appendPluginRecord writes through the Session class's private log; pluginRecordOf is stateless.
  // The DeepSeek chat importer validates its seed with the installed Session log validation before storing it.
  '@komova/kmv-session-store': ['appendPluginRecord', 'pluginRecordOf', 'validateSessionLog'],
  '@komova/kmv-session-persistence': ['SessionPersistenceNotFoundError'],
  // The side conversation's fork matches a missing source with `instanceof` against the installed query's error class.
  '@komova/kmv-session-query': ['SessionQueryError'],
  // Imported titles follow the installed title service's normalization.
  '@komova/kmv-session-title': ['normalizeSessionTitle'],
  // Error classes have instance identity; CUA and Liveshare throw the registry's own copy so `instanceof` against it matches.
  '@komova/kmv-tools': ['defineTool', 'ToolArgsError', 'ToolContextUnavailableError', 'RUN_CODE_NAME'],
  // Readers recognize a deadline's TimeoutReason only by `instanceof` against their own copy.
  '@komova/kmv-timeout': ['deadline', 'timeoutOf'],
  // Imported web tool results must render exactly like the installed web tools' results and cards.
  '@komova/kmv-tool-web': ['fetchMetaFromValue', 'formatFetchOutput', 'formatSearchOutput', 'searchMetaFromValue'],
} as const satisfies HostDependencyExports

/** Exact import specifier to reviewed runtime exports. */
type HostDependencyExports = Readonly<Record<string, readonly string[]>>

/** Complete configurable input to package dependency classification. */
export interface PackageDependencyPolicy {
  readonly clientFaceInclude: readonly string[]
  readonly clientFaceExclude: readonly string[]
  readonly hostPackages: readonly string[]
  readonly requiredServicePeers?: Readonly<Record<string, readonly string[]>>
  readonly configurationOnlyDevDependencies: Readonly<Record<string, readonly string[]>>
  readonly bundledHostImports: Readonly<Record<string, readonly string[]>>
  readonly duplicateSafePackages?: readonly string[]
  readonly safeHostDependencyExports: HostDependencyExports
  readonly peerRequiredHostExports: HostDependencyExports
}

/** Repository dependency policy consumed by verification and benchmarking. */
export const PACKAGE_DEPENDENCY_POLICY: PackageDependencyPolicy = {
  clientFaceInclude: CLIENT_FACE_INCLUDE,
  clientFaceExclude: CLIENT_FACE_EXCLUDE,
  hostPackages: HOST_DEPENDENCY_PACKAGES,
  requiredServicePeers: REQUIRED_SERVICE_PEERS,
  configurationOnlyDevDependencies: CONFIGURATION_ONLY_DEV_DEPENDENCIES,
  bundledHostImports: BUNDLED_HOST_IMPORTS,
  duplicateSafePackages: DUPLICATE_SAFE_PACKAGES,
  safeHostDependencyExports: SAFE_HOST_DEPENDENCY_EXPORTS,
  peerRequiredHostExports: PEER_REQUIRED_HOST_EXPORTS,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether a package manifest declares a dynamically loaded Client entry. */
export function hasClientDeclaration(kmvField: unknown): boolean {
  return isRecord(kmvField) && Object.hasOwn(kmvField, 'client')
}
