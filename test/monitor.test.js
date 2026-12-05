import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createMonitor, LOCK_CHANGED_TRIGGER } from '../src/monitor.js';
import { normalizeConfig } from '../src/config.js';

// A fake Family Link: one child, one tablet.
function setup({ locked = false, config = {} } = {}) {
  const world = { locked, minutes: 30, commands: [], fail: false };
  const clientFactory = () => ({
    async listChildren() {
      if (world.fail) throw new Error('boom');
      return [{ id: 'c1', name: 'Léa' }];
    },
    async listDevices() {
      return [{ id: 'd1', name: 'Tablet', locked: world.locked, screenTimeMinutes: world.minutes }];
    },
    async setLocked(childId, deviceId, value) {
      world.commands.push([childId, deviceId, value]);
    },
  });
  const gladys = createFakeGladys();
  const cfg = normalizeConfig({ cookies: 'SAPISID=x', ...config });
  const monitor = createMonitor(gladys, { getConfig: () => cfg, clientFactory });
  return { world, gladys, monitor };
}

test('Gladys accepts the discovery payload, with every column it needs', async () => {
  const { gladys, monitor } = setup();
  const devices = await monitor.discover();
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(devices.length, 1);
  assert.equal(devices[0].name, 'Léa - Tablet');
  assert.equal(devices[0].features.length, 2);
  for (const feature of devices[0].features) {
    for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[column], undefined, `${feature.name}.${column}`);
    }
    assert.ok(feature.min <= feature.max);
  }
  assert.ok(devices[0].external_id.startsWith('ext:'));
});

test('a refresh publishes the lock and the screen time', async () => {
  const { gladys, monitor } = setup({ locked: true });
  await monitor.refresh();
  const published = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state]),
  );
  assert.deepEqual(published, { lock: 1, 'screen-time': 30 });
});

test('lock_changed fires on a change only, never on the first reading', async () => {
  const { world, gladys, monitor } = setup();
  await monitor.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first reading: no event');
  await monitor.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no change: no event');
  world.locked = true;
  await monitor.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, LOCK_CHANGED_TRIGGER);
  assert.equal(event.data.state, 'locked');
  assert.equal(event.data.child_name, 'Léa');
  assert.equal(event.data.device, monitor.snapshot()[0].external_id);
});

test('our own command is not replayed as a scene event', async () => {
  const { world, gladys, monitor } = setup();
  const [device] = await monitor.discover();
  assert.equal(await monitor.setLocked(device.external_id, true), true);
  assert.deepEqual(world.commands, [['c1', 'd1', true]]);
  world.locked = true; // Google now agrees
  await monitor.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('setValue drives the lock feature and refuses the read-only one', async () => {
  const { world, monitor } = setup();
  const [device] = await monitor.discover();
  const [lock, screen] = device.features;
  await monitor.setValue(lock, 1);
  assert.deepEqual(world.commands, [['c1', 'd1', true]]);
  await assert.rejects(monitor.setValue(screen, 1), /read-only/);
  await assert.rejects(
    monitor.setValue({ external_id: `${device.external_id.replace('d1', 'zz')}:lock` }, 1),
    /Unknown device/,
  );
});

test('setLocked on an unknown device resolves false without calling Google', async () => {
  const { world, monitor } = setup();
  assert.equal(await monitor.setLocked('ext:nope', true), false);
  assert.deepEqual(world.commands, []);
});

test('pollIfDue honors the interval chosen by the user', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { monitor } = setup({ config: { poll_frequency: 300 } });
  assert.equal(await monitor.pollIfDue(), true, 'first poll reads');
  t.mock.timers.tick(60_000);
  assert.equal(await monitor.pollIfDue(), false, 'one minute later: skipped');
  t.mock.timers.tick(250_000);
  assert.equal(await monitor.pollIfDue(), true, 'within the tolerance of 300 s: reads');
});

test('a failed read is reported and retried at the next poll', async () => {
  const { world, monitor } = setup();
  world.fail = true;
  await assert.rejects(monitor.pollIfDue(), /boom/);
  assert.match(monitor.lastError().message, /boom/);
  world.fail = false;
  assert.equal(await monitor.pollIfDue(), true);
  assert.equal(monitor.lastError(), null);
});

test('concurrent refreshes share one read', async () => {
  const { gladys, monitor } = setup();
  await Promise.all([monitor.refresh(), monitor.refresh()]);
  assert.equal(gladys.fake.states.length, 2, 'one reading, two states');
});
