/** Platform-neutral assembly of generated Host Remote contributions. */

import type { Context } from '@komova/cordis'
import productAnalyticsRemote from '@komova/kmv-client-product-analytics/remote'
export type {} from '@komova/kmv-client-product-analytics/remote'
import agentPresetsRemote from '@komova/kmv-agent-preset-registry/remote'
import userQuestionsRemote from '@komova/kmv-user-questions/remote'
import commandsRemote from '@komova/kmv-commands/remote'
import agentTeamsRemote from '@komova/kmv-agent-team/remote'
export type {} from '@komova/kmv-agent-team/remote'
import accountRemote from '@komova/kmv-komova-account/remote'
import settingsControllerRemote from '@komova/kmv-api-settings-controller/remote'
import officeKitRemote from '@komova/kmv-office-kit/remote'
import goalsRemote from '@komova/kmv-goal/remote'
import scheduleRemote from '@komova/kmv-schedule/remote'
import llmRemote from '@komova/kmv-llm/remote'
import dynamicRemote from '@komova/kmv-cordis-host-runner/remote'
import pluginManagerRemote from '@komova/kmv-plugin-manager/remote'
import mcpManagerRemote from '@komova/kmv-mcp-manager/remote'
import toolResultsRemote from '@komova/kmv-client-ui-trajectory/remote'
import pluginRegistryProbeRemote from '@komova/kmv-client-ui-plugin-manager/remote'
import connectorAccountsRemote from '@komova/kmv-client-ui-connector-account/remote'
import pluginMarketRemote from '@komova/kmv-plugin-market/remote'
import actionCardsRemote from '@komova/kmv-action-cards/remote'
import pluginRecommendationsRemote from '@komova/kmv-plugin-recommendations/remote'
import pluginInventoryRemote from '@komova/kmv-host-plugin-inventory/remote'
import messageFeedbackRemote from '@komova/kmv-message-feedback/remote'
import permissionPresetsRemote from '@komova/kmv-permission-presets/remote'
import sessionFeedbackRemote from '@komova/kmv-command-feedback/remote'
import fileUploadsRemote from '@komova/kmv-client-file-upload/remote'
import fileReferencesRemote from '@komova/kmv-file-reference/remote'
import sessionReferencesRemote from '@komova/kmv-session-reference/remote'
import subagentsRemote from '@komova/kmv-subagent/remote'
import sessionStatusRemote from '@komova/kmv-client-ui-session-status/remote'
export type {} from '@komova/kmv-client-ui-session-status/remote'
import sessionRemote from '@komova/kmv-api-session-controller/remote'
import jobRemote from '@komova/kmv-api-job-controller/remote'
import workspaceRemote from '@komova/kmv-api-workspace-controller/remote'
import terminalRemote from '@komova/kmv-api-terminal-controller/remote'
import workspaceFilesRemote from '@komova/kmv-api-workspace-files/remote'
import webRemote from '@komova/kmv-web/remote'
import type { ClientRemote } from '@komova/kmv-api-gateway/client'

export type { ClientRemote } from '@komova/kmv-api-gateway/client'
export type {
  BundleDetail, BundleInfo, BundleRowInfo, ChangeResult, IncompatiblePlugin, InspectOptions, InstallBundleOptions, InstallSpecKind,
  ManagementError, PackageResult,
  PluginChange, PluginEntryId, PluginInfo, PluginInspectProblem, PluginInstallCancellation, PluginInstallFailureKind,
  PluginInstallLogChunk, PluginInstallProgress, PluginInstallRequestId, PluginRegistries, PluginSpecInspection,
  PluginUpdateProgress, PluginUpdateResult, PluginUpdateStep, PluginVersion, PluginVersionList, RegistryAttempt,
  ReadOnlyReason, Registry, RestartReason,
} from '@komova/kmv-plugin-manager/types'
export type { McpManagedServerStatus, McpManagedServerView } from '@komova/kmv-mcp-manager/types'
export type {} from '@komova/kmv-plugin-manager/remote'
export type {} from '@komova/kmv-mcp-manager/remote'
export type {} from '@komova/kmv-client-ui-plugin-manager/remote'
export type {} from '@komova/kmv-client-ui-connector-account/remote'
export type {} from '@komova/kmv-client-ui-trajectory/remote'
export type {} from '@komova/kmv-plugin-market/remote'
export type {} from '@komova/kmv-action-cards/remote'
export type {} from '@komova/kmv-plugin-recommendations/remote'
export type {
  MarketCompatibility, MarketIndexSummary, MarketInstallation, MarketInstallationStatus, MarketListingEntry, MarketListingVersion,
  MarketQuery, MarketSearchResult, MarketSort, PluginDetail, PluginDetailDocumentId, PluginDetailOrigin,
} from '@komova/kmv-plugin-market/types'
export type { PluginInventorySnapshot } from '@komova/kmv-host-plugin-inventory/types'
export type {} from '@komova/kmv-agent-preset-registry/remote'
export type {} from '@komova/kmv-user-questions/remote'
export type {} from '@komova/kmv-commands/remote'
export type {} from '@komova/kmv-web/remote'
export type {} from '@komova/kmv-api-settings-controller/remote'
export type {} from '@komova/kmv-komova-account/remote'
export type {} from '@komova/kmv-goal/remote'
export type {} from '@komova/kmv-schedule/remote'
export type {} from '@komova/kmv-office-kit/remote'
export type {} from '@komova/kmv-llm/remote'
export type {} from '@komova/kmv-host-plugin-inventory/remote'
export type {} from '@komova/kmv-message-feedback/remote'
export type {} from '@komova/kmv-permission-presets/remote'
export type {} from '@komova/kmv-command-feedback/remote'
export type {} from '@komova/kmv-client-file-upload/remote'
export type {} from '@komova/kmv-file-reference/remote'
export type {} from '@komova/kmv-session-reference/remote'
export type {} from '@komova/kmv-subagent/remote'
export type * from '@komova/kmv-subagent/client'
export type {} from '@komova/kmv-api-session-controller/remote'
export type * from '@komova/kmv-api-session-controller/types'
export type {} from '@komova/kmv-api-job-controller/remote'
export type * from '@komova/kmv-api-job-controller/types'
export type {} from '@komova/kmv-api-workspace-controller/remote'
export type * from '@komova/kmv-api-workspace-controller/types'
export type {} from '@komova/kmv-api-workspace-files/remote'
export type * from '@komova/kmv-api-workspace-files/types'
export type {} from '@komova/kmv-api-terminal-controller/remote'
export type * from '@komova/kmv-api-terminal-controller/types'
// The forwarded-event allowlist's selection seat: without it in the consumer's
// compilation face `TypertRemoteEvent` is `never` and every `$on` call fails.
export type { ApiRemoteForwardedEvent } from '../types.ts'
// The owner packages' client-safe `./types` exports supply the `Events`
// signatures `$on` hands to a listener, so a consumer reads the very
// declaration the Host emits rather than a flattened restatement of it.
export type {} from '@komova/kmv-commands/types'
export type {} from '@komova/kmv-web/types'
export type {} from '@komova/kmv-cordis-host-runner/types'
export type {} from '@komova/kmv-credentials/types'
export type {} from '@komova/kmv-llm/types'
export type {} from '@komova/kmv-agent-preset-registry/types'
export type {} from '@komova/kmv-permission-presets/types'
export type {} from '@komova/kmv-settings/types'
export type {} from '@komova/kmv-user-approval/types'
export type {} from '@komova/kmv-user-questions/types'
export type {} from '@komova/kmv-api-session-controller/types'

/**
 * The carrier's Client-facing types, re-exported so a business package names one
 * assembly package instead of both this facade and the Connection plugin. Type-only:
 * the carrier's runtime values stay behind their own module edge.
 */
export type {
  ConnectionHandle, ConnectionSinks, ContentBlock,
  MessageId,
  RpcId, RpcRequest, RpcResponse, RpcResult, SessionId,
  StreamChunk,
} from '@komova/kmv-client-connection/client'
export type {} from '@komova/kmv-api-gateway/client'
export type {} from '@komova/kmv-cordis-host-runner/remote'

// The payload vocabulary of the selected namespaces, re-exported so a Client
// contribution can name what it sends and receives without importing a Host
// package: this assembly is the one place both planes legitimately meet.
export type {
  ApprovalRequestId,
  CordisHalfState,
  CordisDynamicPackageId,
  CordisDynamicPluginId,
  CordisDynamicPluginRunId,
  CordisDynamicRunMode,
  CordisInspectMethodManifest,
  CordisInspectPlatform,
  CordisInspectProviderManifest,
  CordisInspectProviderView,
  CordisInspectQueryRequest,
  CordisInspectQueryResolution,
  CordisInspectQueryResolved,
  CordisInspectRequestId,
  CordisInspectResolveAck,
  CordisRunDiagnostic,
  CordisRunStatus,
  DynamicCordisClientSource,
  DynamicCordisHostHalfResult,
  DynamicCordisInventoryRow,
  DynamicCordisInvokeResult,
  DynamicCordisPackage,
  DynamicCordisRequestResolved,
  DynamicCordisResolveAck,
  DynamicCordisRetracted,
  DynamicCordisRunRequest,
  DynamicCordisRunResolution,
  DynamicCordisRunAttempt,
  DynamicCordisRunResponse,
  DynamicCordisStopResponse,
  DynamicCordisUndefineReceipt,
  RequestRunOutcome,
} from '@komova/kmv-cordis-host-runner/types'
// Credential state vocabulary for the credentials namespace (values never ride it).
export type { CredentialInfo } from '@komova/kmv-credentials/types'
// Redacted namespace vocabulary for the settings namespace (secrets never ride
// it). It travels with its seam, whose `./types` the Client face already reads.
export type {
  SettingsDescribeValue, SettingsNamespaceView, SettingsPathOpView, SettingsSecretView,
} from '@komova/kmv-settings/types'
// Provider registry and discovery vocabulary for the llm namespace.
export type {
  LlmConfigurableProvider, LlmDiscoveredModel,
  LlmModelDiscoveryRequest, LlmNativeAuth, LlmProviderInfo,
} from '@komova/kmv-llm/types'
// Reference-discovery result vocabulary for the fileReferences and
// sessionReferenceResolver namespaces.
export type { FileReferenceCandidate } from '@komova/kmv-file-reference/types'
export type { SessionReferenceMentionCandidate } from '@komova/kmv-session-reference/types'

// The Remote failure vocabulary, re-exported so business packages keep naming
// this assembly alone. Types only: a value export would make spec imports load
// this module's owner /remote artifacts; specs take RemoteError from
// kmv-client-test-runtime instead.
export type {
  RemoteErrorCode, RemoteErrorDetailsMap, RemoteFailure, RemoteResult,
} from '@komova/kmv-typert-protocol'
export type { RemoteHostFacts } from '@komova/kmv-api-gateway/client'

declare module '@komova/cordis' {
  interface Context {
    /** Generated Remote namespaces selected by this Client assembly. */
    remote: ClientRemote
  }
}

/** Required service: the typed Client Remote contribution mount. */
export const inject = ['remote']

/**
 * Mount the Host capabilities explicitly selected for this Client assembly.
 * @param ctx - Client Cordis root carrying the typed API service.
 * @returns disposer after every selected Remote namespace is ready.
 */
export async function apply(ctx: Context): Promise<() => Promise<void>> {
  const disposers: Array<() => Promise<void>> = []
  try {
    for (const contribution of [
      productAnalyticsRemote, agentPresetsRemote, commandsRemote, agentTeamsRemote, settingsControllerRemote, accountRemote,
      goalsRemote, llmRemote, dynamicRemote, scheduleRemote,
      pluginInventoryRemote, pluginManagerRemote, mcpManagerRemote, pluginMarketRemote, pluginRegistryProbeRemote,
      connectorAccountsRemote,
      toolResultsRemote,
      messageFeedbackRemote, sessionFeedbackRemote,
      fileUploadsRemote, fileReferencesRemote, sessionReferencesRemote,
      permissionPresetsRemote, subagentsRemote, sessionRemote, sessionStatusRemote, jobRemote,
      workspaceRemote, workspaceFilesRemote, terminalRemote,
      officeKitRemote, userQuestionsRemote, webRemote, actionCardsRemote, pluginRecommendationsRemote,
    ]) {
      disposers.push(await ctx.remote.$mount(contribution))
    }
  } catch (error) {
    for (const dispose of disposers.reverse()) await dispose()
    throw error
  }
  // Unwound in reverse mount order, so a namespace never outlives one mounted
  // after it.
  return async () => {
    for (const dispose of disposers.reverse()) await dispose()
  }
}
