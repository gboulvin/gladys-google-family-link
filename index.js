// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the Family Link monitor (src/monitor.js). It
// holds NO business logic. This file only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { AuthError } from './src/familylink.js';
import { createMonitor } from './src/monitor.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const monitor = createMonitor(gladys, { getConfig: () => config });

// Tell the user in the Configuration screen whether Google answers.
async function reportStatus(error) {
  if (!error) {
    await gladys.setConnectionStatus(true);
    return;
  }
  const message =
    error instanceof AuthError
      ? {
          en: 'Google refused the cookies: paste fresh ones.',
          fr: 'Google a refusé les cookies : collez-en de nouveaux.',
          de: 'Google hat die Cookies abgelehnt: neue einfügen.',
          es: 'Google rechazó las cookies: pegue unas nuevas.',
        }
      : {
          en: 'Google Family Link is unreachable, check the logs.',
          fr: 'Google Family Link est injoignable, consultez les logs.',
          de: 'Google Family Link ist nicht erreichbar, Logs prüfen.',
          es: 'Google Family Link no responde, revise los registros.',
        };
  await gladys.setConnectionStatus(false, message);
}

// --- Discovery: read Google and publish the children's devices ---------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading Google Family Link');
  try {
    await gladys.publishDiscoveredDevices(await monitor.discover());
    await reportStatus();
  } catch (err) {
    logger.error('Discovery failed', err.message);
    await reportStatus(err);
    throw err;
  }
});

// --- Command: lock or unlock a device ----------------------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await monitor.setValue(feature, value);
});

// --- Polling: Gladys polls once a minute, the user's interval is applied -----
gladys.onPoll(async () => {
  try {
    await monitor.pollIfDue();
    await reportStatus();
  } catch (err) {
    logger.error('Poll failed', err.message);
    await reportStatus(err);
    throw err;
  }
});

// --- Scene actions -----------------------------------------------------------
// Scene TRIGGERS need no handler: the monitor fires `lock_changed`.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(monitor, { fields }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, () => widget.get(monitor));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(monitor, { actionKey, params }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await syncWithGoogle();
});

// Read Google and re-publish the devices (idempotent upsert by external_id).
// Nothing to read without cookies: the user has not configured the integration.
async function syncWithGoogle() {
  if (!config.cookies) {
    await gladys.setConnectionStatus(false, {
      en: 'Paste your Google cookies in the configuration.',
      fr: 'Collez vos cookies Google dans la configuration.',
      de: 'Google-Cookies in der Konfiguration einfügen.',
      es: 'Pegue sus cookies de Google en la configuración.',
    });
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await monitor.discover());
    await reportStatus();
  } catch (err) {
    logger.error('Synchronization failed', err.message);
    await reportStatus(err);
  }
  refreshWidgets(gladys);
}

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await syncWithGoogle();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await reportStatus(err).catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Google Family Link integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
