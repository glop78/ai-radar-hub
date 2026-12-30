export interface AccessEnvConfig {
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
}

export interface AccessVerificationResult {
  ok: boolean;
  status: number;
  sub?: string;
  email?: string;
  reason?: string;
}

interface JwkEntry {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

interface JwksResponse {
  keys?: JwkEntry[];
}

interface CachedJwks {
  issuer: string;
  keys: JwkEntry[];
  fetchedAt: number;
}

const JWKS_TTL_MS = 10 * 60 * 1000;
let cachedJwks: CachedJwks | null = null;

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJsonSegment<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const json = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

function extractAccessToken(request: Request): string | null {
  const headerToken = request.headers.get('Cf-Access-Jwt-Assertion')?.trim();
  if (headerToken) return headerToken;

  const cookie = request.headers.get('Cookie');
  if (!cookie) return null;
  const parts = cookie.split(';');
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === 'CF_Authorization') {
      const value = rest.join('=').trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

function normalizeTeamIssuer(rawDomain: string): string | null {
  const cleaned = rawDomain
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  if (!cleaned || !/^[a-z0-9.-]+$/.test(cleaned)) return null;
  return `https://${cleaned}`;
}

async function fetchJwks(
  issuer: string,
  fetcher: typeof fetch,
  nowMs: number,
): Promise<JwkEntry[] | null> {
  if (cachedJwks && cachedJwks.issuer === issuer && nowMs - cachedJwks.fetchedAt < JWKS_TTL_MS) {
    return cachedJwks.keys;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetcher(`${issuer}/cdn-cgi/access/certs`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as JwksResponse;
    if (!Array.isArray(data.keys) || data.keys.length === 0) return null;
    cachedJwks = { issuer, keys: data.keys, fetchedAt: nowMs };
    return data.keys;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function clearJwksCacheForTests(): void {
  cachedJwks = null;
}

/**
 * Fail-closed Cloudflare Access JWT verifier for /api/admin/*.
 * Rejects with 503 if CF_ACCESS_TEAM_DOMAIN or CF_ACCESS_AUD is missing,
 * and 401 on any missing, malformed, expired, wrong-aud, wrong-iss, or invalid-signature token.
 */
export async function verifyCloudflareAccessJwt(
  request: Request,
  env: AccessEnvConfig,
  options: { fetcher?: typeof fetch; nowSec?: number } = {},
): Promise<AccessVerificationResult> {
  const rawDomain = env.CF_ACCESS_TEAM_DOMAIN?.trim();
  const expectedAud = env.CF_ACCESS_AUD?.trim();
  if (!rawDomain || !expectedAud) {
    return {
      ok: false,
      status: 503,
      reason: 'Cloudflare Access guard not configured (fail-closed)',
    };
  }

  const issuer = normalizeTeamIssuer(rawDomain);
  if (!issuer) {
    return {
      ok: false,
      status: 503,
      reason: 'Invalid CF_ACCESS_TEAM_DOMAIN configuration',
    };
  }

  const token = extractAccessToken(request);
  if (!token) {
    return { ok: false, status: 401, reason: 'Missing Cloudflare Access JWT' };
  }

  const segments = token.split('.');
  if (segments.length !== 3) {
    return { ok: false, status: 401, reason: 'Malformed JWT structure' };
  }

  const header = decodeJsonSegment<{ alg?: string; kid?: string; typ?: string }>(segments[0]);
  const payload = decodeJsonSegment<{
    iss?: string;
    aud?: string | string[];
    exp?: number;
    nbf?: number;
    sub?: string;
    email?: string;
  }>(segments[1]);

  if (!header || !payload) {
    return { ok: false, status: 401, reason: 'Invalid JWT JSON payload' };
  }
  if (header.alg !== 'RS256' || !header.kid) {
    return { ok: false, status: 401, reason: 'Unsupported JWT algorithm or missing kid' };
  }

  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, status: 401, reason: 'JWT expired or missing exp' };
  }
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 30) {
    return { ok: false, status: 401, reason: 'JWT not yet valid' };
  }

  const tokenIssuer = payload.iss?.replace(/\/+$/, '').toLowerCase();
  if (tokenIssuer !== issuer) {
    return { ok: false, status: 401, reason: 'JWT issuer mismatch' };
  }

  const audList = Array.isArray(payload.aud)
    ? payload.aud
    : typeof payload.aud === 'string'
      ? [payload.aud]
      : [];
  if (!audList.includes(expectedAud)) {
    return { ok: false, status: 401, reason: 'JWT audience mismatch' };
  }

  const fetcher = options.fetcher ?? fetch;
  const keys = await fetchJwks(issuer, fetcher, nowSec * 1000);
  if (!keys) {
    return { ok: false, status: 503, reason: 'Unable to fetch Cloudflare Access JWKS' };
  }

  const jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA' && k.n && k.e);
  if (!jwk) {
    return { ok: false, status: 401, reason: 'Signing key not found in JWKS' };
  }

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      {
        kty: 'RSA',
        n: jwk.n,
        e: jwk.e,
        alg: 'RS256',
        ext: true,
      },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );

    const signedData = new TextEncoder().encode(`${segments[0]}.${segments[1]}`);
    const signature = base64UrlToUint8Array(segments[2]);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, signature, signedData);
    if (!valid) {
      return { ok: false, status: 401, reason: 'Invalid JWT signature' };
    }
  } catch {
    return { ok: false, status: 401, reason: 'JWT cryptographic verification failed' };
  }

  return {
    ok: true,
    status: 200,
    sub: payload.sub,
    email: payload.email,
  };
}
