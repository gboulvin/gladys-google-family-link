// -----------------------------------------------------------------------------
// The Family Link monitor: the one place that turns what Google reports into
// Gladys devices, states and scene events, and Gladys commands into Google
// calls. index.js, scenes.js and widgets.js all go through it.
//
// Devices: one Gladys device per supervised child device, with
//   - a `lock` switch (1 = locked): controllable, with feedback;
//   - a read-only `screen-time` sensor (minutes used today).
// The platform id is `<childId>.<deviceId>`: both are ids Google never reuses.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { createFamilyLinkClient } from './familylink.js';

const logger = createLogger({ name: 'monitor' });

const DEVICE_TYPE = 'child-device';
const FEATURE = { LOCK: 'lock', SCREEN_TIME: 'screen-time' };

// Scene trigger key, as declared in the manifest. Keys are forever.
export const LOCK_CHANGED_TRIGGER = 'lock_changed';
export const SCENE_TRIGGER_KEYS = [LOCK_CHANGED_TRIGGER];

// A day has 1440 minutes: the range of the screen time sensor.
const MINUTES_PER_DAY = 1440;
const HEARTBEAT_MS = 30 * 60 * 1000;
// Gladys' poll ticks drift by a few ms: a read due within the next half-minute
// runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ getConfig: () => object, clientFactory?: Function }} options
 */
export function createMonitor(gladys, { getConfig, clientFactory = createFamilyLinkClient }) {
  // external_id -> { childId, childName, deviceId, name, locked, screenTimeMinutes }
  const known = new Map();
  let lastRefresh;
  let lastError = null;
  let pending = null;

  const client = () => clientFactory({ cookies: getConfig().cookies });
  const idsOf = (entry) => gladys.externalIds(DEVICE_TYPE, `${entry.childId}.${entry.deviceId}`);

  async function fetchAll() {
    const api = client();
    const entries = [];
    for (const child of await api.listChildren()) {
      for (const device of await api.listDevices(child.id)) {
        entries.push({
          childId: child.id,
          childName: child.name,
          deviceId: device.id,
          name: `${child.name} - ${device.name}`,
          locked: device.locked,
          screenTimeMinutes: device.screenTimeMinutes,
        });
      }
    }
    return entries;
  }

  /** Read Google, publish the changed states, fire `lock_changed` on a change. */
  async function refresh() {
    // Concurrent callers (several polls at once, a widget) share one read.
    pending ??= (async () => {
      try {
        const entries = await fetchAll();
        const states = [];
        for (const entry of entries) {
          const { device, feature } = idsOf(entry);
          const before = known.get(device);
          known.set(device, entry);
          states.push(
            { device_feature_external_id: feature(FEATURE.LOCK), state: entry.locked ? 1 : 0 },
            {
              device_feature_external_id: feature(FEATURE.SCREEN_TIME),
              state: entry.screenTimeMinutes,
            },
          );
          // Only a CHANGE seen after a first reading is an event: a restart
          // must not replay the current state to the scenes.
          if (before && before.locked !== entry.locked) {
            await fireLockChanged(device, entry);
          }
        }
        await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
        lastRefresh = Date.now();
        lastError = null;
        return entries;
      } catch (error) {
        lastError = error;
        throw error;
      } finally {
        pending = null;
      }
    })();
    return pending;
  }

  async function fireLockChanged(externalId, entry) {
    logger.info(`Lock changed: ${entry.name} -> ${entry.locked ? 'locked' : 'unlocked'}`);
    // `data` is flat; only the keys declared in the trigger are kept.
    await gladys.publishSceneEvent(LOCK_CHANGED_TRIGGER, {
      device: externalId,
      state: entry.locked ? 'locked' : 'unlocked',
      device_name: entry.name,
      child_name: entry.childName,
    });
  }

  function buildDevice(entry) {
    const ids = idsOf(entry);
    return {
      name: entry.name,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Locked',
          external_id: ids.feature(FEATURE.LOCK),
          category: DEVICE_FEATURE_CATEGORIES.LOCK,
          type: DEVICE_FEATURE_TYPES.LOCK.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
        {
          name: 'Screen time today',
          external_id: ids.feature(FEATURE.SCREEN_TIME),
          category: DEVICE_FEATURE_CATEGORIES.DURATION,
          type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
          unit: DEVICE_FEATURE_UNITS.MINUTES,
          min: 0,
          max: MINUTES_PER_DAY,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
      ],
    };
  }

  return {
    refresh,

    /** Discovery: read Google and return the devices to publish. */
    async discover() {
      return (await refresh()).map(buildDevice);
    },

    /** The devices already read (discovery payload), no network. */
    knownDevices() {
      return [...known.values()].map(buildDevice);
    },

    /** Snapshot for the widget: `[{ external_id, name, locked, ... }]`. */
    snapshot() {
      return [...known.entries()].map(([external_id, entry]) => ({ external_id, ...entry }));
    },

    lastError: () => lastError,

    /** `onPoll`: read Google when the interval chosen by the user elapsed. */
    async pollIfDue() {
      const due =
        lastRefresh === undefined ||
        Date.now() - lastRefresh >= getConfig().poll_frequency * 1000 - POLL_TOLERANCE_MS;
      if (!due) {
        return false;
      }
      await refresh();
      return true;
    },

    /**
     * Lock or unlock a device by its external_id. Resolves false for an
     * unknown device. The new state is published right away, and remembered so
     * the next read does not turn our own command into a scene event.
     */
    async setLocked(externalId, locked) {
      if (known.size === 0) {
        await refresh().catch((error) =>
          logger.warn(`Refresh before command failed: ${error.message}`),
        );
      }
      const entry = known.get(externalId);
      if (!entry) {
        return false;
      }
      await client().setLocked(entry.childId, entry.deviceId, locked);
      entry.locked = locked;
      await gladys.publishState(idsOf(entry).feature(FEATURE.LOCK), locked ? 1 : 0);
      return true;
    },

    /** `onSetValue` entry point: only the lock feature is controllable. */
    async setValue(feature, value) {
      const [externalId] = feature.external_id.split(`:${FEATURE.LOCK}`);
      if (!feature.external_id.endsWith(`:${FEATURE.LOCK}`)) {
        throw new Error(`Feature ${feature.external_id} is read-only`);
      }
      if (!(await this.setLocked(externalId, value === 1))) {
        throw new Error(`Unknown device ${externalId}`);
      }
    },
  };
}
