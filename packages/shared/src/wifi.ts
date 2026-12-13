import type { Settings } from './types';

/** Escape per the de-facto WIFI: QR spec (ZXing): backslash, semicolon, comma, colon and double quote. */
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

/** Builds e.g. WIFI:T:WPA;S:name;P:password;; which phone cameras offer to join. */
export function wifiQrPayload(wifi: Settings['wifi']): string {
  const parts = [`T:${wifi.security}`, `S:${escapeWifi(wifi.ssid)}`];
  if (wifi.security !== 'nopass') parts.push(`P:${escapeWifi(wifi.password)}`);
  if (wifi.hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}
