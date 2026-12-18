// Pendo Track Event helper.
// Sends a Track Event through the Pendo agent when it is loaded.
// A tracking failure never interrupts the app flow.
export interface PendoTrackProperties {
  [key: string]: string | number | boolean;
}

export function trackPendoEvent(eventName: string, properties: PendoTrackProperties = {}) {
  try {
    if (typeof pendo !== 'undefined' && pendo && typeof pendo.track === 'function') {
      pendo.track(eventName, properties);
    }
  } catch (e) {
    console.error('Pendo track event failed', eventName, e);
  }
}
