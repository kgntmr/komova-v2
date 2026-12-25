/**
 * Virtual root of the worker host's in-memory filesystem. Kept
 * in one module so the process shim, the path/os shims, and the VFS image
 * collector cannot drift apart.
 */

/** Virtual filesystem root; `process.cwd()` and every absolute path start here. */
export const KMV_ROOT = '/kmv'

/** `$KMV_HOME`: durable-state directory inside the image. */
export const KMV_HOME = `${KMV_ROOT}/home`

/** Flat, symlink-free package tree resolved by the worker module loader. */
export const KMV_NODE_MODULES = `${KMV_ROOT}/node_modules`

/** Image configuration directory: the VFS manifest and the shipped agent presets. */
export const KMV_CONFIG = `${KMV_ROOT}/config`

/** Default (empty) workspace directory. */
export const KMV_WORKSPACE = `${KMV_ROOT}/workspace`

/** Temporary directory reported by `os.tmpdir()`. */
export const KMV_TMP = `${KMV_ROOT}/tmp`
