/** Plugin-owned styles embedded in the anonymous script, with the same lifetime as its element. */
export const pairingStyles = `
kmv-device-pairing {
  display: block;
  min-width: 0;
}

.kmv-device-pairing-pairing {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  font-size: 13px;
  line-height: 1.5;
}

.kmv-device-pairing-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.kmv-device-pairing-panel[hidden] {
  display: none;
}

.kmv-device-pairing-title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
}

.kmv-device-pairing-hint,
.kmv-device-pairing-message,
.kmv-device-pairing-countdown {
  margin: 0;
  color: var(--kmw-alias-label-secondary, color-mix(in srgb, currentColor 72%, transparent));
}

.kmv-device-pairing-countdown {
  flex: none;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.kmv-device-pairing-message {
  min-width: 0;
  overflow-wrap: anywhere;
}

.kmv-device-pairing-message[role='alert'],
.kmv-device-pairing-panel[data-state='denied'] .kmv-device-pairing-message,
.kmv-device-pairing-panel[data-state='expired'] .kmv-device-pairing-message {
  grid-column: 1 / -1;
  padding: 12px;
  border: 0.5px solid color-mix(in srgb, var(--kmv-pairing-banner-color) 40%, transparent);
  border-radius: var(--kmw-radius-lg, 12px);
  color: var(--kmw-alias-label-primary, light-dark(#222, #eee));
  line-height: 20px;
}

.kmv-device-pairing-message[role='alert'] {
  --kmv-pairing-banner-color: var(--kmw-alias-state-error-primary, light-dark(#ec1313, #f25a5a));
  background: color-mix(in srgb, var(--kmv-pairing-banner-color) 10%, transparent);
}

.kmv-device-pairing-panel[data-state='denied'] .kmv-device-pairing-message,
.kmv-device-pairing-panel[data-state='expired'] .kmv-device-pairing-message {
  --kmv-pairing-banner-color: var(--kmw-alias-state-warn-primary, light-dark(#bd720b, #e7a53c));
  background: var(--kmw-alias-state-warn-tertiary, color-mix(in srgb, var(--kmv-pairing-banner-color) 10%, transparent));
}

.kmv-device-pairing-code {
  padding: 8px 0;
  text-align: center;
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, monospace);
  font-size: 24px;
  font-weight: 500;
  letter-spacing: 3px;
  overflow-wrap: anywhere;
  color: var(--kmw-alias-label-primary, light-dark(#222, #eee));
}

.kmv-device-pairing-feedback {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}

.kmv-device-pairing-countdown {
  grid-column: 2;
}

.kmv-device-pairing-button {
  box-sizing: border-box;
  min-height: 44px;
  padding: 8px 12px;
  font: inherit;
  font-weight: 500;
  border: 0.5px solid var(--kmw-alias-border-l2, color-mix(in srgb, currentColor 16%, transparent));
  border-radius: var(--kmw-radius-sm, 8px);
  color: var(--kmw-alias-label-primary, light-dark(#222, #eee));
  background: var(--kmw-alias-bg-layer-1, light-dark(#fff, #232324));
  cursor: pointer;
}

.kmv-device-pairing-button:disabled {
  cursor: default;
}

.kmv-device-pairing-button:disabled:not(.kmv-device-pairing-primary) {
  color: var(--kmw-alias-label-tertiary, color-mix(in srgb, currentColor 48%, transparent));
}

.kmv-device-pairing-button:focus-visible {
  outline-style: solid;
  outline-offset: 2px;
}

.kmv-device-pairing-primary {
  font-size: 14px;
  line-height: 1.5;
  color: var(--kmw-alias-label-primary-foreground, light-dark(#fff, #222));
  background: var(--kmw-alias-button-primary-fill, light-dark(#222, #eee));
  border: 0;
}

@media (hover: hover) {
  .kmv-device-pairing-button:hover:not(:disabled) {
    background: var(--kmw-alias-interactive-bg-hover, light-dark(#f5f5f5, #303031));
  }

  .kmv-device-pairing-primary:hover:not(:disabled) {
    background: var(--kmw-alias-button-primary-hover, light-dark(#3c3c3d, #d4d4d4));
  }
}
`
