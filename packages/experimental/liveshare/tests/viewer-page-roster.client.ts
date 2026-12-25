/**
 * Test-only client roster of the assembled viewer page.
 *
 * A served viewer page is the owner's own Web shell with the owner's client plugins; this roster is the
 * subset the viewer page specs need: the wire plugin, the Gateway, remote access, the Session/Workspace controllers,
 * Session status, the menu service, presentation plugins, and the Liveshare `./client` face, which mounts the viewer
 * surfaces when the carrier names a share. Every row is the package's own `/client` face registered as a module-table
 * factory. It must be imported only after {@link prepareViewerRemoteFaces} answered the generated
 * `/remote` faces these plugins import.
 *
 * @module @komova/kmv-experimental-liveshare/tests/viewer-page-roster
 */

import * as apiGateway from '@komova/kmv-api-gateway/client'
import * as apiRemoteAccess from '@komova/kmv-api-remote-access/client'
import * as apiRemotes from '@komova/kmv-api-remotes/client'
import * as apiSessionController from '@komova/kmv-api-session-controller/client'
import * as apiWorkspaceController from '@komova/kmv-api-workspace-controller/client'
import * as clientConnection from '@komova/kmv-client-connection/client'
import * as clientFileUpload from '@komova/kmv-client-file-upload/client'
import * as clientLocale from '@komova/kmv-client-locale/client'
import * as clientModules from '@komova/kmv-client-modules/client'
import * as clientResources from '@komova/kmv-client-resources/client'
import * as clientShortcuts from '@komova/kmv-client-shortcuts/client'
import * as uiAttachment from '@komova/kmv-client-ui-attachment/client'
import * as uiChat from '@komova/kmv-client-ui-chat/client'
import * as uiContextMenu from '@komova/kmv-client-ui-context-menu/client'
import * as uiConversation from '@komova/kmv-client-ui-conversation/client'
import * as uiDeliverables from '@komova/kmv-client-ui-deliverables/client'
import * as uiFileDrag from '@komova/kmv-client-ui-file-drag/client'
import * as uiLayout from '@komova/kmv-client-ui-layout/client'
import * as uiRenderer from '@komova/kmv-client-ui-renderer/client'
import * as uiResponsive from '@komova/kmv-client-ui-responsive/client'
import * as uiSession from '@komova/kmv-client-ui-session/client'
import * as uiSessionStatus from '@komova/kmv-client-ui-session-status/client'
import * as uiSettings from '@komova/kmv-client-ui-settings/client'
import * as uiSidebar from '@komova/kmv-client-ui-sidebar/client'
import * as uiSidebarRight from '@komova/kmv-client-ui-sidebar-right/client'
import * as uiTheme from '@komova/kmv-client-ui-theme/client'
import * as uiTool from '@komova/kmv-client-ui-tool/client'
import * as uiTrajectory from '@komova/kmv-client-ui-trajectory/client'
import * as uiWorkspace from '@komova/kmv-client-ui-workspace/client'
import * as typertRegistry from '@komova/kmv-typert-registry/client'
import * as liveshare from '../src/client/index.ts'

/** One module-table row: the entry id the Loader creates, and that plugin's client exports. */
export interface ViewerPageRosterRow {
  readonly id: string
  readonly exports: Readonly<Record<string, unknown>>
}

/** Entry id of the module-system bootstrap whose exports the facade hands to the module system. */
export const VIEWER_PAGE_BOOTSTRAP_ID = '@komova/kmv-client-modules'

/** The viewer page roster; Cordis composes these entries by service injection, so order is irrelevant. */
export const VIEWER_PAGE_ROSTER: readonly ViewerPageRosterRow[] = [
  { id: '@komova/kmv-typert-registry', exports: typertRegistry },
  { id: '@komova/kmv-experimental-liveshare', exports: liveshare },
  { id: VIEWER_PAGE_BOOTSTRAP_ID, exports: clientModules },
  { id: '@komova/kmv-client-connection', exports: clientConnection },
  { id: '@komova/kmv-api-gateway', exports: apiGateway },
  { id: '@komova/kmv-api-remote-access', exports: apiRemoteAccess },
  { id: '@komova/kmv-api-remotes', exports: apiRemotes },
  { id: '@komova/kmv-api-session-controller', exports: apiSessionController },
  { id: '@komova/kmv-api-workspace-controller', exports: apiWorkspaceController },
  { id: '@komova/kmv-client-file-upload', exports: clientFileUpload },
  { id: '@komova/kmv-client-locale', exports: clientLocale },
  { id: '@komova/kmv-client-resources', exports: clientResources },
  { id: '@komova/kmv-client-shortcuts', exports: clientShortcuts },
  { id: '@komova/kmv-client-ui-renderer', exports: uiRenderer },
  { id: '@komova/kmv-client-ui-theme', exports: uiTheme },
  { id: '@komova/kmv-client-ui-settings', exports: uiSettings },
  { id: '@komova/kmv-client-ui-layout', exports: uiLayout },
  { id: '@komova/kmv-client-ui-responsive', exports: uiResponsive },
  { id: '@komova/kmv-client-ui-session', exports: uiSession },
  { id: '@komova/kmv-client-ui-session-status', exports: uiSessionStatus },
  { id: '@komova/kmv-client-ui-sidebar', exports: uiSidebar },
  { id: '@komova/kmv-client-ui-conversation', exports: uiConversation },
  { id: '@komova/kmv-client-ui-chat', exports: uiChat },
  { id: '@komova/kmv-client-ui-context-menu', exports: uiContextMenu },
  { id: '@komova/kmv-client-ui-tool', exports: uiTool },
  { id: '@komova/kmv-client-ui-attachment', exports: uiAttachment },
  { id: '@komova/kmv-client-ui-file-drag', exports: uiFileDrag },
  { id: '@komova/kmv-client-ui-sidebar-right', exports: uiSidebarRight },
  { id: '@komova/kmv-client-ui-trajectory', exports: uiTrajectory },
  { id: '@komova/kmv-client-ui-deliverables', exports: uiDeliverables },
  { id: '@komova/kmv-client-ui-workspace', exports: uiWorkspace },
]
