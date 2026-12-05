import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuthError, createFamilyLinkClient, readCookie, sapisidHash } from '../src/familylink.js';

const COOKIES = 'SID=x; SAPISID=secret-value; HSID=y';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('readCookie finds a cookie and ignores the others', () => {
  assert.equal(readCookie(COOKIES, 'SAPISID'), 'secret-value');
  assert.equal(readCookie('a=b=c', 'a'), 'b=c');
  assert.equal(readCookie(COOKIES, 'nope'), undefined);
});

test('sapisidHash is the SHA-1 of "<ts> <sapisid> <origin>"', () => {
  const header = sapisidHash('abc', 1_700_000_000_000);
  assert.match(header, /^SAPISIDHASH 1700000000_[0-9a-f]{40}$/);
  assert.equal(header, sapisidHash('abc', 1_700_000_000_999));
  assert.notEqual(header, sapisidHash('abd', 1_700_000_000_000));
});

test('listChildren keeps the supervised members only', async () => {
  const calls = [];
  const client = createFamilyLinkClient({ cookies: COOKIES }, async (url, init) => {
    calls.push({ url, init });
    return json({
      members: [
        { userId: '1', profile: { displayName: 'Parent' } },
        {
          userId: '2',
          profile: { displayName: 'Léa' },
          memberSupervisionInfo: { isSupervisedMember: true },
        },
      ],
    });
  });
  assert.deepEqual(await client.listChildren(), [{ id: '2', name: 'Léa' }]);
  assert.match(calls[0].url, /\/families\/mine\/members$/);
  assert.match(calls[0].init.headers.Authorization, /^SAPISIDHASH /);
});

test('listDevices sums the usage of each device in minutes', async () => {
  const client = createFamilyLinkClient({ cookies: COOKIES }, async () =>
    json({
      deviceInfo: [
        {
          deviceId: 'd1',
          displayInfo: { friendlyName: 'Tablet', model: 'Pixel' },
          deviceLocked: true,
        },
        { deviceId: 'd2', displayInfo: { friendlyName: 'Phone' } },
      ],
      appUsageSessions: [
        { deviceId: 'd1', usage: '600s' },
        { deviceId: 'd1', usage: '1800.5s' },
        { deviceId: 'd2', usage: '60s' },
      ],
    }),
  );
  const devices = await client.listDevices('2');
  assert.deepEqual(
    devices.map((d) => [d.id, d.name, d.locked, d.screenTimeMinutes]),
    [
      ['d1', 'Tablet', true, 40],
      ['d2', 'Phone', false, 1],
    ],
  );
});

test('setLocked posts the lock or unlock override', async () => {
  const bodies = [];
  const client = createFamilyLinkClient({ cookies: COOKIES }, async (url, init) => {
    bodies.push({ url, method: init.method, body: JSON.parse(init.body) });
    return new Response('', { status: 200 });
  });
  await client.setLocked('2', 'd1', true);
  await client.setLocked('2', 'd1', false);
  assert.equal(bodies[0].method, 'POST');
  assert.match(bodies[0].url, /\/people\/2\/timeLimitOverrides:batchCreate$/);
  assert.equal(bodies[0].body[1][0][2], 1);
  assert.equal(bodies[1].body[1][0][2], 4);
});

test('a missing SAPISID or a refused session is an AuthError', async () => {
  const noCookie = createFamilyLinkClient({ cookies: 'SID=x' }, async () => json({}));
  await assert.rejects(noCookie.listChildren(), AuthError);
  const refused = createFamilyLinkClient({ cookies: COOKIES }, async () => json({}, 401));
  await assert.rejects(refused.listChildren(), AuthError);
});

test('another HTTP error is a plain error that does not leak the cookies', async () => {
  const client = createFamilyLinkClient({ cookies: COOKIES }, async () => json({}, 500));
  await assert.rejects(client.listChildren(), (error) => {
    assert.ok(!(error instanceof AuthError));
    assert.ok(!error.message.includes('secret-value'));
    return true;
  });
});
