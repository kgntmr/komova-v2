/**
 * The local execution-host provider as a fixture plugin. A profile row finds a bare package name only through the kmv
 * installation's dependency graph, which reaches `kmv-exec-host` and `kmv-exec-host-policy` through the Execution Host
 * bundle but not `kmv-exec-host-local`; this file imports it from this package's development dependencies.
 */
export * from '@komova/kmv-exec-host-local'
