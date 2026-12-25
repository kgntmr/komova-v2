/** Gesture-time path resolution for Chat-owned file references. */
import type { Context } from '@komova/cordis'
import type { SessionId } from '@komova/kmv-session/types'
import { listedWorkingDirectory, resolveWorkspacePath } from '@komova/kmv-util-workspace-path'

/**
 * Bind path resolution to the originating Session without capturing its current directory.
 * @param ctx - Chat plugin context.
 * @param sessionId - Original Session identity.
 * @returns Resolver that reads the Session's listed working directory at each call.
 */
export function sessionFilePath(ctx: Context, sessionId: SessionId): (path: string) => string {
  return path => resolveWorkspacePath(listedWorkingDirectory(ctx.sessions.list.getSnapshot(), sessionId), path)
}
