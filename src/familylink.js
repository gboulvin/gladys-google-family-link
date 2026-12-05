// -----------------------------------------------------------------------------
// Client of the Google Family Link web API.
//
// Google publishes NO public API for Family Link: like the Home Assistant
// integration, this client talks to the private endpoints the
// familylink.google.com web app uses, authenticated with the cookies of a
// Google session (the SAPISID cookie signs each request). Those endpoints can
// change without notice: everything that depends on them lives in this file,
// and `fetch` is injected so the tests never touch the network.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';

const BASE_URL = 'https://kidsmanagement-pa.clients6.google.com/kidsmanagement/v1';
const ORIGIN = 'https://familylink.google.com';
// Public key of the Family Link web app (not a secret of the user).
const WEB_API_KEY = 'AIzaSyAQb1gupaAuQWzuCyaFoUnRSSJAGtq_Dsw';

// Values of the `overrideAction` of a time limit override.
const OVERRIDE_LOCK = 1;
const OVERRIDE_UNLOCK = 4;

const REQUEST_TIMEOUT_MS = 20_000;

/** Raised for a refused session: the user has to paste fresh cookies. */
export class AuthError extends Error {}

/**
 * Read one cookie out of a `Cookie` header string.
 * @param {string} header e.g. "SID=abc; SAPISID=def"
 * @param {string} name cookie name
 */
export function readCookie(header, name) {
  for (const part of String(header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      return rest.join('=');
    }
  }
  return undefined;
}

/** `SAPISIDHASH` authorization value Google web apps expect. */
export function sapisidHash(sapisid, now = Date.now()) {
  const timestamp = Math.floor(now / 1000);
  const digest = createHash('sha1').update(`${timestamp} ${sapisid} ${ORIGIN}`).digest('hex');
  return `SAPISIDHASH ${timestamp}_${digest}`;
}

/** Seconds in a duration such as "5400s" or "5400.5s". */
function secondsOf(duration) {
  const seconds = Number.parseFloat(String(duration ?? '0'));
  return Number.isFinite(seconds) ? seconds : 0;
}

/**
 * Create a Family Link client.
 * @param {{ cookies: string }} options the `Cookie` header of a Google session
 * @param {typeof fetch} [fetchImpl] injected in the tests
 */
export function createFamilyLinkClient({ cookies }, fetchImpl = fetch) {
  async function call(path, { method = 'GET', body } = {}) {
    const sapisid = readCookie(cookies, 'SAPISID') ?? readCookie(cookies, '__Secure-3PAPISID');
    if (!sapisid) {
      throw new AuthError('The cookies hold no SAPISID: paste the full Cookie header.');
    }
    const response = await fetchImpl(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: sapisidHash(sapisid),
        Cookie: cookies,
        Origin: ORIGIN,
        'X-Goog-Api-Key': WEB_API_KEY,
        'Content-Type': 'application/json+protobuf',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403) {
      throw new AuthError(`Google refused the session (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      throw new Error(`Family Link answered HTTP ${response.status}`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : {};
  }

  return {
    /** Supervised children of the family: `[{ id, name }]`. */
    async listChildren() {
      const { members = [] } = await call('/families/mine/members');
      return members
        .filter((member) => member.memberSupervisionInfo?.isSupervisedMember)
        .map((member) => ({
          id: member.userId,
          name: member.profile?.displayName ?? member.userId,
        }));
    },

    /** Devices of one child: `[{ id, name, model, locked, screenTimeMinutes }]`. */
    async listDevices(childId) {
      const query =
        'capabilities=CAPABILITY_APP_USAGE_SESSION&capabilities=CAPABILITY_SUPERVISION_CAPABILITIES';
      const { deviceInfo = [], appUsageSessions = [] } = await call(
        `/people/${encodeURIComponent(childId)}/appsandusage?${query}`,
      );
      return deviceInfo.map((info) => ({
        id: info.deviceId,
        name: info.displayInfo?.friendlyName ?? info.deviceId,
        model: info.displayInfo?.model ?? '',
        locked: Boolean(info.deviceLocked ?? info.supervisionState?.locked),
        screenTimeMinutes: Math.round(
          appUsageSessions
            .filter((session) => session.deviceId === info.deviceId)
            .reduce((total, session) => total + secondsOf(session.usage), 0) / 60,
        ),
      }));
    },

    /** Lock or unlock one device of one child. */
    async setLocked(childId, deviceId, locked) {
      await call(`/people/${encodeURIComponent(childId)}/timeLimitOverrides:batchCreate`, {
        method: 'POST',
        body: [childId, [[null, null, locked ? OVERRIDE_LOCK : OVERRIDE_UNLOCK, deviceId]], [1]],
      });
    },
  };
}
