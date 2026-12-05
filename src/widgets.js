// -----------------------------------------------------------------------------
// Dashboard widget: the lock state and screen time of the children's devices,
// with a button to read Google again. Declared in the manifest `widgets`.
// The content is declarative (no HTML): the core renders it.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

export const FAMILY_STATUS_WIDGET = 'family_status';
const ACTIONS = { REFRESH: 'refresh' };

// The widget content has a size budget: show the first devices only.
const MAX_DEVICES = 12;

const LOCKED = { en: 'Locked', fr: 'Verrouillé', de: 'Gesperrt', es: 'Bloqueado' };
const UNLOCKED = { en: 'Unlocked', fr: 'Déverrouillé', de: 'Entsperrt', es: 'Desbloqueado' };

export const WIDGETS = {
  [FAMILY_STATUS_WIDGET]: {
    async get(monitor) {
      logger.debug(`onWidgetGet <- ${FAMILY_STATUS_WIDGET}`);
      const devices = monitor.snapshot().slice(0, MAX_DEVICES);
      const components = [];
      if (devices.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No device yet: fill in the cookies, then scan for devices.',
            fr: "Aucun appareil : renseignez les cookies, puis lancez la recherche d'appareils.",
            de: 'Noch kein Gerät: Cookies eintragen, dann nach Geräten suchen.',
            es: 'Ningún dispositivo: introduzca las cookies y busque dispositivos.',
          },
        });
      } else {
        components.push({
          type: 'status',
          items: devices.map((device) => ({
            label: device.name,
            icon: device.locked ? 'lock' : 'unlock',
            value: device.locked ? LOCKED : UNLOCKED,
            color: device.locked ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
          })),
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      return { ttl_seconds: 300, components };
    },

    async action(monitor, { actionKey }) {
      logger.info(`onWidgetAction <- ${FAMILY_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await monitor.refresh();
        return {
          en: 'Devices refreshed.',
          fr: 'Appareils actualisés.',
          de: 'Geräte aktualisiert.',
          es: 'Dispositivos actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
