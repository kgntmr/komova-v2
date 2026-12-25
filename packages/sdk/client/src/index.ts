/**
 * TypeScript client SDK for the Komova runtime: spawn the
 * same-version `kmv --profile sdk` runtime as a subprocess and drive agent
 * turns over stdio JSON-RPC. `Komova` is the high-level run API;
 * `KomovaClient` is the lower-level protocol client. A pure library — it
 * registers nothing on a Cordis context; named profiles and ordered patch
 * files customize the runtime process it spawns.
 *
 * @module @komova/kmv-sdk-client
 */

export { Komova, KomovaSession, validatedSessionEvent } from './api.ts'
export type { RunOptions } from './api.ts'
export {
  KomovaClient,
  RequestTimeoutError,
  SdkProtocolError,
  TransportClosedError,
} from './client.ts'
export type { NotificationSubscription } from './client.ts'
export { JsonRpcResponseError } from '@komova/kmv-sdk-protocol'
export type {
  ContentBlock,
  SdkEncodedImageBlock,
  SdkPromptContentBlock,
  SdkUserQuestionAnswer,
  SdkUserQuestionResult,
  SdkUserQuestionRequest,
  KomovaOptions,
  KomovaClientOptions,
  KomovaNotification,
  NotificationFilter,
  RunResult,
} from './types.ts'
