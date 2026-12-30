const BLOCKED_HOSTNAME_SUFFIXES = ['.local', '.internal', '.localhost', '.home.arpa'];

function parseIpv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function isPrivateOrReservedIpv4(octets: number[]): boolean {
  const [a, b] = octets;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedIpv6(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host.includes(':')) return false;
  if (host === '::' || host === '::1') return true;
  if (host.startsWith('fc') || host.startsWith('fd')) return true;
  if (/^fe[89ab]/.test(host)) return true;
  if (host.includes('::ffff:') || host.startsWith('0:0:0:0:0:ffff:')) return true;
  return false;
}

export function validatePublicHttpUrl(rawUrl: string): { valid: boolean; normalized?: string; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Invalid URL syntax' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: `Disallowed scheme: ${parsed.protocol}` };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Credentials in URL are disallowed' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host === 'metadata.google.internal') {
    return { valid: false, reason: `Blocked hostname: ${host}` };
  }
  if (BLOCKED_HOSTNAME_SUFFIXES.some((s) => host.endsWith(s))) {
    return { valid: false, reason: `Blocked internal suffix: ${host}` };
  }

  const ipv4 = parseIpv4(host);
  if (ipv4 && isPrivateOrReservedIpv4(ipv4)) {
    return { valid: false, reason: `Blocked private IPv4: ${host}` };
  }
  if (isBlockedIpv6(host)) {
    return { valid: false, reason: `Blocked private IPv6: ${host}` };
  }

  return { valid: true, normalized: parsed.toString() };
}

export function escapeXml(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd)
    ) {
      out += value[i];
    }
  }
  return out
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function sha256Bytes(value: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return new Uint8Array(digest);
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = await sha256Bytes(value);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function verifyBearerTokenWeb(
  authorizationHeader: string | null | undefined,
  expectedToken: string | undefined,
): Promise<'ok' | 'invalid' | 'missing_config'> {
  const configured = expectedToken?.trim();
  if (!configured) return 'missing_config';
  if (!authorizationHeader) return 'invalid';

  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  if (!match) return 'invalid';
  const provided = match[1].trim();
  if (!provided) return 'invalid';

  const [a, b] = await Promise.all([sha256Bytes(provided), sha256Bytes(configured)]);
  return constantTimeEqualBytes(a, b) ? 'ok' : 'invalid';
}
