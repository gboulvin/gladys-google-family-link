// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene, declared in the
// manifest `scene_actions` and registered by index.js with `onSceneAction`.
// The trigger side (`lock_changed`) is fired by src/monitor.js.
//
// Throwing fails THIS action only; the declared `outputs` are scalars. An
// action never fires a scene event itself (a scene bound to it would loop).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

const lockAction =
  (locked) =>
  async (monitor, { fields }) => {
    logger.info(`Scene action ${locked ? 'lock' : 'unlock'}_device <- ${fields.device}`);
    // A device Gladys no longer knows is reported through the output, not thrown.
    return { done: await monitor.setLocked(fields.device, locked) };
  };

export const SCENE_ACTIONS = {
  lock_device: lockAction(true),
  unlock_device: lockAction(false),

  async refresh_devices(monitor) {
    const devices = await monitor.refresh();
    return { devices: devices.length };
  },
};
