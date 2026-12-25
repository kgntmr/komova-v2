/**
 * Public package manifest and plugin display types, with no runtime exports.
 * @module @komova/kmv-package-manifest
 */

export type {
  ClientModuleStylesheetDescriptor,
  ClientModuleStyleContext,
  ClientModuleMeta,
  ClientModuleMetaFactory,
  ClientAsyncRequireOptions,
  ClientBundleRequire,
  ClientModuleFactory,
  KmvClientModuleManifest,
} from './client-module.ts'

export type {
  KmvBundleManifest,
  KmvClientManifest,
  KmvEnginesManifest,
  KmvManifest,
  KmvPackageManifest,
  KmvProfileManifest,
  LocalizedText,
  PluginLocalizedMeta,
} from './types.ts'
