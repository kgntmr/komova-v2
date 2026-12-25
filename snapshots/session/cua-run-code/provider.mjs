/** Real CUA registration with an isolated fixture at the native byte-stream boundary. */
import { CuaConfig, installCua } from '@komova/kmv-cua'
import { COMMON_GUIDANCE, PLATFORM_INPUT_NOTES } from '@komova/kmv-cua/guidance'
import { createNativeFixture } from './native-channel.mjs'

export const name = 'cua-run-code-fixture'
export const inject = ['computerUse', 'tools', 'systemPrompt', 'subprocess', 'agents']
export const Config = CuaConfig

/** @param {import('@komova/cordis').Context} ctx @param {import('@komova/kmv-cua').CuaConfig} config */
export function apply(ctx, config) {
  installFixture(ctx, config, createNativeFixture())
}

/**
 * @param {import('@komova/cordis').Context} ctx - Provider scope.
 * @param {import('@komova/kmv-cua').CuaConfig} config - CUA provider options.
 * @param {ReturnType<typeof createNativeFixture>} fixture - Native request receiver for this scenario.
 */
export function installFixture(ctx, config, fixture) {
  installCua(ctx, config, {
    helperPath: process.execPath,
    heldInputState: true,
    createChannel: fixture.createChannel,
    getGuidance: () => COMMON_GUIDANCE.replace(PLATFORM_INPUT_NOTES, ''),
    capabilities: { platform: 'macos', methods: ['getCapabilities', 'getApp', 'getState', 'click', 'screenshot', 'sendKeyEvent', 'toggleMouse'],
      appLevelAccessibility: true, keyboard: ['app'], browser: false, coordinateSpace: 'screenshot-pixels' },
    permissionParameters: (_method, permission, locale) => ({ permission, locale }),
  })
}
