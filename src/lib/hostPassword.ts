import { createHmac, timingSafeEqual } from 'crypto';
import { verifyMeetingCapability } from '@/lib/meetingAuth';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface StoredHostSecret {
  hostPassword: string;
  hostToken: string;
  createdAt: number;
}

const globalForHostSecrets = globalThis as typeof globalThis & {
  __jummpHostSecrets?: Map<string, StoredHostSecret>;
};

const hostSecrets =
  globalForHostSecrets.__jummpHostSecrets ?? new Map<string, StoredHostSecret>();
globalForHostSecrets.__jummpHostSecrets = hostSecrets;

function getSecret(): string {
  const secret = process.env.MEETING_TOKEN_SECRET || process.env.LIVEKIT_API_SECRET;
  if (!secret || secret.length < 24) {
    throw new Error('MEETING_TOKEN_SECRET must be configured with at least 24 characters');
  }
  return secret;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Generates a clean, easy-to-copy deterministic host password (WIPA-XXXXXX)
 * bound cryptographically to the room code and server signing secret.
 */
export function generateHostPassword(room: string): string {
  const digest = createHmac('sha256', getSecret())
    .update(`jummp-host-password:${room}`)
    .digest();

  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[digest[i] % ALPHABET.length];
  }
  return `WIPA-${code}`;
}

export function saveRoomHostSecret(
  room: string,
  hostPassword: string,
  hostToken: string
): void {
  hostSecrets.set(room, {
    hostPassword,
    hostToken,
    createdAt: Date.now(),
  });
}

export function verifyRoomHostPassword(
  room: string,
  candidateInput: string | null | undefined
): boolean {
  if (!room || !candidateInput || typeof candidateInput !== 'string') {
    return false;
  }

  const trimmed = candidateInput.trim();
  if (!trimmed) return false;

  // 1. Check if caller passed a valid hostToken directly
  if (verifyMeetingCapability(trimmed, room, 'host')) {
    return true;
  }

  const normalized = trimmed.toUpperCase();

  // 2. Check in-memory room store
  const stored = hostSecrets.get(room);
  if (stored && safeEqual(normalized, stored.hostPassword.toUpperCase())) {
    return true;
  }

  // 3. Stateless HMAC verification (works across all serverless instances)
  try {
    const expected = generateHostPassword(room);
    return safeEqual(normalized, expected.toUpperCase());
  } catch {
    return false;
  }
}
