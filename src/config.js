// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides defaults and normalizes the received
// object, so the rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of Google. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see src/monitor.js).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // The cookies come from a pasted text: trim the line breaks around it.
    cookies: String(raw.cookies ?? '').trim(),
    poll_frequency: Number.isFinite(frequency) ? frequency : DEFAULT_CONFIG.poll_frequency,
  };
}
