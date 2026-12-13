import { networkInterfaces } from 'node:os';

const VIRTUAL = /vmware|virtualbox|vbox|vethernet|hyper-v|wsl|docker|loopback|tailscale|zerotier|vpn|tap|tun/i;
const WIFI = /wi-?fi|wlan|wireless|^en0$/i;
const WIRED = /ethernet|^eth|^en\d/i;

/** IPv4 addresses phones on the same network can reach, best guess first (Wi-Fi, then wired, then virtual adapters). */
export function lanAddresses(): string[] {
  const rank = (name: string) => (VIRTUAL.test(name) ? 3 : WIFI.test(name) ? 0 : WIRED.test(name) ? 1 : 2);
  return Object.entries(networkInterfaces())
    .flatMap(([name, list]) => (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, address: i.address })))
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map((i) => i.address);
}
