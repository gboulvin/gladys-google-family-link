# Google Family Link

Lock your children's devices and follow their screen time from Gladys, through Google Family Link.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Google Family Link** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Google has no public Family Link API: the integration uses the same private endpoints as the Family Link web page, with the cookies of a Google session. These endpoints are not documented by Google and may change; the integration is cloud only.

1. Sign in at [families.google.com](https://families.google.com/families) with the parent account.
2. Open the browser developer tools (Network tab), reload, pick a request to Google and copy its **Cookie** request header. It must contain `SAPISID`.
3. Paste it in the **Google cookies** field of the integration and save. The value is stored as a secret and never logged.
4. Optional: change the **Refresh interval** (60 s to 1 h, 5 minutes by default).

Cookies expire. When Google refuses them, the status shows it: paste fresh ones.

## Usage

Run a scan in the **Discovery** tab: every device of every supervised child is listed. Each device gets:

- **Locked**: switch it to lock or unlock the device (its state follows Family Link);
- **Screen time today**: minutes used today (read-only).

## Scenes and dashboards

- **Trigger "Device lock changed"**: a device was locked or unlocked, from Gladys or from Family Link. Filter by device or new state; variables: `state`, `device_name`, `child_name`. The first reading after a start fires nothing.
- **Actions "Lock a device"**, **"Unlock a device"** (output `done`) and **"Refresh the devices"** (output `devices`).
- **Widget "Children's devices"**: lock state of each device, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-google-family-link/issues).
