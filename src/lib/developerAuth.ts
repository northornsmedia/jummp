import { timingSafeEqual } from 'crypto';
import { NextRequest } from 'next/server';

export interface DeveloperAuthResult {
  authorized: boolean;
  mode: 'api_key' | 'sandbox' | 'unauthorized';
  reason?: string;
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Extracts a bearer token or x-api-key header from an incoming request.
 */
export function extractApiKey(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const xApiKey = req.headers.get('x-api-key')?.trim();
  return xApiKey || null;
}

/**
 * Verifies developer API access.
 * - If JUMMP_DEVELOPER_API_KEY is configured, the caller must present a matching key.
 * - If not configured, non-destructive endpoints run in 'sandbox' mode unless requireStrictKey is true.
 */
export function verifyDeveloperApiKey(
  req: NextRequest,
  options: { requireStrictKey?: boolean } = {}
): DeveloperAuthResult {
  const configuredKey = process.env.JUMMP_DEVELOPER_API_KEY || process.env.DEVELOPER_API_KEY;
  const presentedKey = extractApiKey(req);

  if (!configuredKey) {
    if (options.requireStrictKey) {
      return {
        authorized: false,
        mode: 'unauthorized',
        reason: 'JUMMP_DEVELOPER_API_KEY is not configured on the server.',
      };
    }
    return { authorized: true, mode: 'sandbox' };
  }

  if (!presentedKey) {
    return {
      authorized: false,
      mode: 'unauthorized',
      reason: 'Missing API key. Pass Authorization: Bearer <API_KEY> or x-api-key header.',
    };
  }

  if (!safeCompare(presentedKey, configuredKey)) {
    return {
      authorized: false,
      mode: 'unauthorized',
      reason: 'Invalid API key.',
    };
  }

  return { authorized: true, mode: 'api_key' };
}

export function getPublicBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  if (host) return `${proto}://${host}`;
  return 'https://jummp.live';
}
