/** Filesystem ownership for the Electron-managed desktop installation. */

import { join } from 'node:path'
import { resolveKmvHome } from '@komova/kmv-home-paths'

/** Stable desktop installation paths under the shared Komova home. */
export interface DesktopPaths {
  readonly profile: string
  readonly lock: string
}

/**
 * Resolve every Electron-owned path without changing the shared data roots.
 * @param kmvHome - Komova home shared with npm-installed kmv.
 * @returns immutable desktop path set.
 */
export function resolveDesktopPaths(kmvHome: string = resolveKmvHome()): DesktopPaths {
  return {
    profile: join(kmvHome, 'profiles', 'desktop'),
    lock: join(kmvHome, 'profiles', 'desktop', 'lock'),
  }
}
