import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createMonitor } from '../src/monitor.js';
import { FAMILY_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const widget = WIDGETS[FAMILY_STATUS_WIDGET];

function setup(devices) {
  const gladys = createFakeGladys();
  const config = normalizeConfig({ cookies: 'SAPISID=x' });
  const monitor = createMonitor(gladys, {
    getConfig: () => config,
    clientFactory: () => ({
      listChildren: async () => [{ id: 'c1', name: 'Léa' }],
      listDevices: async () => devices,
    }),
  });
  return { gladys, monitor };
}

test('the empty widget is valid and says what to do', async () => {
  const { monitor } = setup([]);
  const content = await widget.get(monitor);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the widget lists the devices with their lock state', async () => {
  const { monitor } = setup([
    { id: 'd1', name: 'Tablet', locked: true, screenTimeMinutes: 1 },
    { id: 'd2', name: 'Phone', locked: false, screenTimeMinutes: 2 },
  ]);
  await monitor.refresh();
  const content = await widget.get(monitor);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.deepEqual(
    status.items.map((i) => [i.label, i.value.en]),
    [
      ['Léa - Tablet', 'Locked'],
      ['Léa - Phone', 'Unlocked'],
    ],
  );
});

test('the refresh button reads Google again and answers a short toast', async () => {
  const { monitor } = setup([{ id: 'd1', name: 'Tablet', locked: false, screenTimeMinutes: 1 }]);
  const button = (await widget.get(monitor)).components.find((c) => c.type === 'button');
  const toast = await widget.action(monitor, { actionKey: button.action.key, params: {} });
  assert.ok(toast.en.length <= 200);
  assert.equal(monitor.snapshot().length, 1);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { monitor } = setup([]);
  await assert.rejects(
    widget.action(monitor, { actionKey: 'x', params: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
