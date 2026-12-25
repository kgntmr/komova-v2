/**
 * Resolve the public SDK launch configuration to one kmv subprocess.
 * @module @komova/kmv-sdk-client/launch
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { KomovaClientOptions } from './types.ts'

/** Default bound for a profile to answer the SDK initialize handshake. */
export const DEFAULT_INITIALIZE_TIMEOUT_MS = 10_000

/** Internal generic process launch used by the transport and fake-runtime tests. */
export interface RuntimeProcessOptions {
  command: string
  args: string[]
  cwd?: string
  /** Materialize the complete child environment when the client starts its subprocess. */
  environment: () => NodeJS.ProcessEnv
  description: string
  initializeTimeoutMs: number
  requestTimeoutMs?: number
  shutdownTimeoutMs?: number
  disposeEofGraceMs?: number
  disposeGraceMs?: number
}

/** Node argv plus internal profile patches required by one resolved kmv entry. */
export interface KmvNodeLaunch {
  /** Arguments before the profile selector. */
  nodeArgs: string[]
  /** Internal patches applied below caller-supplied patches. */
  patches: string[]
  /** Environment values required by the resolved entry mode. */
  environment: NodeJS.ProcessEnv
}

interface PackageManifest {
  version?: unknown
  bin?: unknown
}

/** Read a package manifest from one resolved package.json URL. */
function manifest(url: string): PackageManifest {
  return JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as PackageManifest
}

/**
 * Resolve and version-check a kmv executable from package manifests.
 * @param kmvManifestUrl - resolved URL of the kmv package manifest.
 * @param clientManifestUrl - resolved URL of the SDK client manifest.
 * @returns the absolute kmv executable path.
 */
export function resolveKmvBinFromManifests(kmvManifestUrl: string, clientManifestUrl: string): string {
  const kmvManifest = manifest(kmvManifestUrl)
  const clientManifest = manifest(clientManifestUrl)
  if (typeof kmvManifest.version !== 'string' || kmvManifest.version !== clientManifest.version) {
    throw new Error(`kmv SDK client ${String(clientManifest.version)} requires the same kmv version, got ${String(kmvManifest.version)}`)
  }
  const bin = typeof kmvManifest.bin === 'object' && kmvManifest.bin !== null
    ? (kmvManifest.bin as Record<string, unknown>).kmv
    : kmvManifest.bin
  if (typeof bin !== 'string' || bin === '') throw new Error('@komova/kmv declares no kmv executable')
  return resolve(dirname(fileURLToPath(kmvManifestUrl)), bin)
}

/**
 * Resolve and version-check the built kmv executable installed with this SDK.
 * @returns the absolute built executable path, whether or not it exists in a source checkout.
 */
export function installedKmvBin(): string {
  return resolveKmvBinFromManifests(
    import.meta.resolve('@komova/kmv/package.json'),
    new URL('../package.json', import.meta.url).href,
  )
}

/**
 * Resolve the Node launch for one same-version kmv package.
 * @param kmvManifestUrl - resolved URL of the kmv package manifest.
 * @param clientManifestUrl - resolved URL of the SDK client manifest.
 * @param sourceLoaderUrl - optional absolute tsx loader URL for deterministic tests.
 * @returns built output, or the source entry plus its compatibility patch and tsx environment.
 */
export function resolveKmvNodeLaunchFromManifests(
  kmvManifestUrl: string,
  clientManifestUrl: string,
  sourceLoaderUrl?: string,
): KmvNodeLaunch {
  const bin = resolveKmvBinFromManifests(kmvManifestUrl, clientManifestUrl)
  if (existsSync(bin)) return { nodeArgs: [bin], patches: [], environment: {} }

  const packageDir = dirname(fileURLToPath(kmvManifestUrl))
  const sourceBin = resolve(packageDir, 'src/bin.ts')
  const sourcePatch = resolve(packageDir, 'src/sdk-source.cordis.patch.yml')
  const sourceTsconfig = resolve(packageDir, 'tsconfig.json')
  if (!existsSync(sourceBin) || !existsSync(sourcePatch) || !existsSync(sourceTsconfig)) {
    throw new Error(
      `@komova/kmv is missing its built executable ${bin} and complete source launch files ${sourceBin}, ${sourcePatch}, ${sourceTsconfig}`,
    )
  }
  const loader = sourceLoaderUrl ?? import.meta.resolve('tsx/esm')
  return {
    nodeArgs: ['--import', loader, sourceBin],
    patches: [sourcePatch],
    environment: { TSX_TSCONFIG_PATH: sourceTsconfig },
  }
}

/**
 * Resolve the installed kmv package to a built or source Node launch.
 * @returns the launch descriptor for the current checkout or installed package.
 */
function installedKmvNodeLaunch(): KmvNodeLaunch {
  return resolveKmvNodeLaunchFromManifests(
    import.meta.resolve('@komova/kmv/package.json'),
    new URL('../package.json', import.meta.url).href,
  )
}

/**
 * Resolve caller-relative filesystem inputs and construct canonical kmv argv.
 * @param options - public SDK launch options.
 * @param callerCwd - parent-process directory used for lexical resolution.
 * @returns one generic subprocess spec for the JSON-RPC transport.
 */
export function resolveKmvLaunch(
  options: KomovaClientOptions = {},
  callerCwd: string = process.cwd(),
): RuntimeProcessOptions {
  const profile = options.profile ?? 'sdk'
  const kmvLaunch = options.kmvBin === undefined
    ? installedKmvNodeLaunch()
    : { nodeArgs: [resolve(callerCwd, options.kmvBin)], patches: [], environment: {} }
  const patches = [
    ...kmvLaunch.patches,
    ...(options.patches ?? []).map(path => resolve(callerCwd, path)),
  ]
  const kmvHome = options.kmvHome === undefined ? undefined : resolve(callerCwd, options.kmvHome)
  return {
    command: process.execPath,
    args: [...kmvLaunch.nodeArgs, '--profile', profile, ...patches.flatMap(path => ['--patch', path])],
    ...options.processCwd === undefined ? {} : { cwd: resolve(callerCwd, options.processCwd) },
    environment: () => ({
      ...(options.env ?? process.env),
      ...kmvLaunch.environment,
      ...kmvHome === undefined ? {} : { KMV_HOME: kmvHome },
    }),
    description: `kmv profile ${JSON.stringify(profile)}`,
    initializeTimeoutMs: options.initializeTimeoutMs ?? DEFAULT_INITIALIZE_TIMEOUT_MS,
    ...options.requestTimeoutMs === undefined ? {} : { requestTimeoutMs: options.requestTimeoutMs },
    ...options.shutdownTimeoutMs === undefined ? {} : { shutdownTimeoutMs: options.shutdownTimeoutMs },
    ...options.disposeEofGraceMs === undefined ? {} : { disposeEofGraceMs: options.disposeEofGraceMs },
    ...options.disposeGraceMs === undefined ? {} : { disposeGraceMs: options.disposeGraceMs },
  }
}
