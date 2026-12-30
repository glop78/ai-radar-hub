const BLOCKED_HOSTNAME_SUFFIXES = ['.local', '.internal', '.localhost', '.home.arpa'];

export interface UrlValidationResult {
  valid: boolean;
  reason?: string;
  normalized?: string;
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) {
    return null;
  }
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const n = Number(part);
    if (n < 0 || n > 255) {
      return null;
    }
    nums.push(n);
  }
  return nums;
}

function isPrivateOrReservedIpv4(octets: number[]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // RFC1918 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // Loopback 127.0.0.0/8
  if (a === 169 && b === 254) return true; // Link-local 169.254.0.0/16 (cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918 172.16.0.0/12
  if (a === 192 && b === 168) return true; // RFC1918 192.168.0.0/16
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIpv6(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host.includes(':')) {
    return false;
  }
  if (host === '::' || host === '::1') {
    return true;
  }
  if (host.startsWith('fc') || host.startsWith('fd')) {
    return true; // ULA fc00::/7
  }
  if (/^fe[89ab]/.test(host)) {
    return true; // Link-local fe80::/10
  }
  // WHATWG URL normalizes [::ffff:127.0.0.1] to [::ffff:7f00:1]; block all IPv4-mapped IPv6 literals.
  if (host.includes('::ffff:') || host.startsWith('0:0:0:0:0:ffff:')) {
    return true;
  }
  return false;
}

export function validateExternalUrl(rawUrl: string): UrlValidationResult {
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

  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return { valid: false, reason: `Blocked internal suffix: ${host}` };
  }

  const ipv4 = parseIpv4(host);
  if (ipv4 && isPrivateOrReservedIpv4(ipv4)) {
    return { valid: false, reason: `Blocked private/reserved IPv4: ${host}` };
  }

  if (isBlockedIpv6(host)) {
    return { valid: false, reason: `Blocked private/reserved IPv6: ${host}` };
  }

  return { valid: true, normalized: parsed.toString() };
}

export function sanitizeLinkUrl(rawUrl: string, fallbackUrl: string): string {
  const check = validateExternalUrl(rawUrl);
  if (check.valid && check.normalized) {
    return check.normalized;
  }
  return fallbackUrl;
}

export function canonicalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'source'];
    for (const key of dropParams) {
      parsed.searchParams.delete(key);
    }
    parsed.hostname = parsed.hostname.toLowerCase();
    const cleanedPath = parsed.pathname.replace(/\/+$/, '') || '/';
    parsed.pathname = cleanedPath;
    return parsed.toString();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

/** Deterministic FNV-1a 64-bit-ish hex digest (portable across Node, GH Actions & Cloudflare Workers). */
export function hashString(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d{2,6});/g, (match, dec) => {
      const code = Number(dec);
      if (!Number.isInteger(code) || code < 32 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    })
    .replace(/&#x([0-9a-f]{2,6});/gi, (match, hex) => {
      const code = Number.parseInt(hex, 16);
      if (!Number.isInteger(code) || code < 32 || code > 0x10ffff) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    });
}

export function stripHtmlToText(input: string, maxLen = 320): string {
  // Decode entities first (GitHub Atom encodes <h2> as &lt;h2&gt; when XML parser leaves entities raw).
  let cleaned = decodeEntities(input);
  cleaned = cleaned
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  cleaned = decodeEntities(cleaned)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  accept?: string;
}

export interface SafeFetchResult {
  ok: boolean;
  status: number | null;
  latencyMs: number;
  body: string;
  finalUrl: string;
  error?: string;
}

export async function safeFetchText(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 9000;
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  const maxRedirects = options.maxRedirects ?? 3;
  const start = Date.now();

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = validateExternalUrl(currentUrl);
    if (!check.valid || !check.normalized) {
      return {
        ok: false,
        status: null,
        latencyMs: Date.now() - start,
        body: '',
        finalUrl: currentUrl,
        error: check.reason ?? 'Blocked URL',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(check.normalized, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'AI-Radar-Hub/2026.12 (+https://github.com/ai-radar-hub)',
          Accept: options.accept ?? 'application/json, application/atom+xml, application/rss+xml, text/xml;q=0.9, */*;q=0.5',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === maxRedirects) {
          return {
            ok: false,
            status: response.status,
            latencyMs: Date.now() - start,
            body: '',
            finalUrl: check.normalized,
            error: 'Redirect limit reached or missing Location header',
          };
        }
        currentUrl = new URL(location, check.normalized).toString();
        continue;
      }

      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          latencyMs: Date.now() - start,
          body: '',
          finalUrl: check.normalized,
          error: `HTTP ${response.status}`,
        };
      }

      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader) {
        const declared = Number(contentLengthHeader);
        if (Number.isFinite(declared) && declared > maxBytes) {
          return {
            ok: false,
            status: response.status,
            latencyMs: Date.now() - start,
            body: '',
            finalUrl: check.normalized,
            error: `Response exceeds size limit (${declared} > ${maxBytes} bytes)`,
          };
        }
      }

      const reader = response.body?.getReader();
      if (!reader) {
        const text = await response.text();
        if (text.length > maxBytes) {
          return {
            ok: false,
            status: response.status,
            latencyMs: Date.now() - start,
            body: '',
            finalUrl: check.normalized,
            error: `Response exceeds size limit (${maxBytes} bytes)`,
          };
        }
        return {
          ok: true,
          status: response.status,
          latencyMs: Date.now() - start,
          body: text,
          finalUrl: check.normalized,
        };
      }

      const decoder = new TextDecoder('utf-8');
      let totalBytes = 0;
      let body = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          return {
            ok: false,
            status: response.status,
            latencyMs: Date.now() - start,
            body: '',
            finalUrl: check.normalized,
            error: `Response exceeded maxBytes (${maxBytes})`,
          };
        }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();

      return {
        ok: true,
        status: response.status,
        latencyMs: Date.now() - start,
        body,
        finalUrl: check.normalized,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.name === 'AbortError'
            ? `Timeout after ${timeoutMs}ms`
            : error.message
          : 'Network error';
      return {
        ok: false,
        status: null,
        latencyMs: Date.now() - start,
        body: '',
        finalUrl: check.normalized,
        error: message,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    status: null,
    latencyMs: Date.now() - start,
    body: '',
    finalUrl: currentUrl,
    error: 'Exhausted redirect loop',
  };
}
