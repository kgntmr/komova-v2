---
kind: upgrade-guide
description: "Move account plugin composition and Remote imports to the concrete komova-account service."
---

# Account service and Remote imports

English | [中文](guide.zh.md)

## Change

`@komova/kmv-komova-account` is a concrete `KomovaAccount` service owning browser login, stored credentials, and the `account` Remote namespace. The abstract account class, `@komova/kmv-komova-account-platform`, and `@komova/kmv-api-account-controller` are removed. Existing `ctx.komovaAccount` and `ctx.remote.account` operations retain their names and arguments. Host-only credential methods are not Remote operations. The `/types` entry remains available without loading the service implementation.

Stored credentials keep the `komova-account-platform/default` and `komova-account-platform/device` keys; this package change does not require signing in again.

## Migration

1. Replace `@komova/kmv-komova-account-platform` with `@komova/kmv-komova-account` in custom plugin rows and dependencies. Keep the existing `komova-account` row id and configuration. Remove any `account-controller` row and its package dependency.
2. Import `KomovaAccount` instead of `PlatformAccount`. The class is concrete; custom subclasses of the former abstract account definition must be updated. Existing imports of shared types from `@komova/kmv-komova-account/types` remain valid.
3. Replace old provider or controller `/remote` and `/typert` imports with `@komova/kmv-komova-account/remote` and `@komova/kmv-komova-account/typert`.
4. Import Platform header and cookie helpers from `@komova/kmv-komova-account/client-metadata`. Read the configuration schema from `KomovaAccount.Config`. Stop calling `installAccountTaskCancellation` directly: mounting the service installs it. `isRunningAccountTask` is internal.
5. Rebuild custom compositions and verify login, notification queries, sign-out, and cancellation of account state subscriptions. Confirm that Remote exports omit `resolveToken`, `rejectToken`, `getPlatformSession`, and `getDeviceIdentity`.
