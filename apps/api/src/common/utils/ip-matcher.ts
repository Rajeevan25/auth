import net from 'net';

/**
 * Normalizes IPv4-mapped IPv6 addresses (e.g. "::ffff:192.168.1.1" -> "192.168.1.1").
 */
export function normalizeIp(rawIp: string): string {
  const trimmed = rawIp.trim();
  if (trimmed.startsWith('::ffff:')) {
    const candidate = trimmed.slice(7);
    if (net.isIPv4(candidate)) return candidate;
  }
  return trimmed;
}

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function ipv6ToBigInt(ip: string): bigint {
  // Expand "::" shorthand
  const halves = ip.split('::');
  let groups: string[] = [];
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves[1] ? halves[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    groups = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  } else {
    groups = ip.split(':');
  }
  return groups.reduce((acc, g) => (acc << 16n) | BigInt(parseInt(g || '0', 16)), 0n);
}

/**
 * Checks whether `clientIp` matches an exact IP or CIDR range (IPv4 or IPv6).
 */
export function ipMatchesCidr(rawClientIp: string, rawRule: string): boolean {
  const clientIp = normalizeIp(rawClientIp);
  const rule = normalizeIp(rawRule);

  if (!rule.includes('/')) {
    return clientIp === rule;
  }

  const [network, prefixStr] = rule.split('/');
  const prefix = Number(prefixStr);
  if (!Number.isInteger(prefix) || prefix < 0) return false;

  if (net.isIPv4(clientIp) && net.isIPv4(network)) {
    if (prefix > 32) return false;
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    return (ipv4ToInt(clientIp) & mask) === (ipv4ToInt(network) & mask);
  }

  if (net.isIPv6(clientIp) && net.isIPv6(network)) {
    if (prefix > 128) return false;
    const mask =
      prefix === 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - prefix)) - 1n);
    return (ipv6ToBigInt(clientIp) & mask) === (ipv6ToBigInt(network) & mask);
  }

  return false;
}
