import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createMonitor, LOCK_CHANGED_TRIGGER } from '../src/monitor.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const declaration = (key) => manifest.scene_actions.find((a) => a.key === key);

function setup() {
  const commands = [];
  const clientFactory = () => ({
    listChildren: async () => [{ id: 'c1', name: 'Léa' }],
    listDevices: async () => [{ id: 'd1', name: 'Tablet', locked: false, screenTimeMinutes: 5 }],
    setLocked: async (...args) => commands.push(args),
  });
  const gladys = createFakeGladys();
  const config = normalizeConfig({ cookies: 'SAPISID=x' });
  return {
    commands,
    gladys,
    monitor: createMonitor(gladys, { getConfig: () => config, clientFactory }),
  };
}

test('lock_device and unlock_device command the chosen device', async () => {
  const { commands, monitor } = setup();
  const [device] = await monitor.discover();
  assert.deepEqual(
    await SCENE_ACTIONS.lock_device(monitor, { fields: { device: device.external_id } }),
    { done: true },
  );
  assert.deepEqual(
    await SCENE_ACTIONS.unlock_device(monitor, { fields: { device: device.external_id } }),
    { done: true },
  );
  assert.deepEqual(commands, [
    ['c1', 'd1', true],
    ['c1', 'd1', false],
  ]);
});

test('an unknown device is reported through the output, not thrown', async () => {
  const { monitor } = setup();
  assert.deepEqual(await SCENE_ACTIONS.lock_device(monitor, { fields: { device: 'ext:nope' } }), {
    done: false,
  });
});

test('refresh_devices returns the number of devices found', async () => {
  const { monitor } = setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh_devices(monitor, { fields: {} }), { devices: 1 });
});

test('every output only carries declared keys', async () => {
  const { monitor } = setup();
  const [device] = await monitor.discover();
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    const outputs = await handler(monitor, { fields: { device: device.external_id } });
    for (const output of Object.keys(outputs)) {
      assert.ok(keysOf(declaration(key).outputs).includes(output), `${key}.${output}`);
    }
  }
});

test('the lock_changed event only carries keys the trigger declares', async () => {
  const world = { locked: false };
  const gladys = createFakeGladys();
  const config = normalizeConfig({ cookies: 'SAPISID=x' });
  const monitor = createMonitor(gladys, {
    getConfig: () => config,
    clientFactory: () => ({
      listChildren: async () => [{ id: 'c1', name: 'Léa' }],
      listDevices: async () => [
        { id: 'd1', name: 'T', locked: world.locked, screenTimeMinutes: 0 },
      ],
    }),
  });
  await monitor.refresh();
  world.locked = true;
  await monitor.refresh();
  const trigger = manifest.scene_triggers.find((t) => t.key === LOCK_CHANGED_TRIGGER);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  const [{ data }] = gladys.fake.sceneEvents;
  for (const [key, value] of Object.entries(data)) {
    assert.ok(declared.includes(key), `data.${key} would be dropped by the core`);
    assert.notEqual(typeof value, 'object');
  }
  const states = trigger.fields.find((f) => f.key === 'state').options.map((o) => o.value);
  assert.ok(states.includes(data.state));
});
