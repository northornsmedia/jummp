import { createHmac, timingSafeEqual } from 'crypto';
import { isUuidFormat, supabase } from '@/lib/supabaseClient';

export interface RoomExpirationMetadata {
  room: string;
  title?: string;
  hostName?: string;
  webinarMode?: boolean;
  scheduledAt?: string | null;
  durationMinutes?: number | null;
  expiresAt?: string | null;
  createdAt?: string;
}

const globalForRoomMeta = globalThis as typeof globalThis & {
  __jummpRoomMeta?: Map<string, RoomExpirationMetadata>;
};

const roomMetaStore =
  globalForRoomMeta.__jummpRoomMeta ?? new Map<string, RoomExpirationMetadata>();
globalForRoomMeta.__jummpRoomMeta = roomMetaStore;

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

export function saveRoomExpirationMetadata(meta: RoomExpirationMetadata): void {
  roomMetaStore.set(meta.room, meta);
}

export function getRoomExpirationMetadata(room: string): RoomExpirationMetadata | null {
  return roomMetaStore.get(room) ?? null;
}

/**
 * Creates a compact, tamper-proof expiration token (<expUnixMs>.<hmac>)
 * so joinUrl/embedUrl can enforce expiration even across stateless serverless instances.
 */
export function createRoomExpiryToken(room: string, expiresAtIso: string): string {
  const expMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expMs)) {
    throw new Error('Invalid expiresAt timestamp');
  }
  const sig = createHmac('sha256', getSecret())
    .update(`jummp-room-exp:${room}:${expMs}`)
    .digest('base64url')
    .slice(0, 22);
  return `${expMs}.${sig}`;
}

export function verifyRoomExpiryToken(
  room: string,
  token: string | null | undefined
): string | null {
  if (!room || !token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [expStr, sig] = parts;
  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || expMs <= 0 || !sig) return null;

  try {
    const expectedSig = createHmac('sha256', getSecret())
      .update(`jummp-room-exp:${room}:${expMs}`)
      .digest('base64url')
      .slice(0, 22);
    if (!safeEqual(sig, expectedSig)) return null;
    return new Date(expMs).toISOString();
  } catch {
    return null;
  }
}

export function isTimestampExpired(expiresAtIso: string | null | undefined): boolean {
  if (!expiresAtIso) return false;
  const ms = Date.parse(expiresAtIso);
  return Number.isFinite(ms) && Date.now() > ms;
}

export async function resolveRoomExpiration(
  room: string,
  expToken?: string | null
): Promise<{
  expired: boolean;
  expiresAt: string | null;
  durationMinutes: number | null;
  metadata: RoomExpirationMetadata | null;
}> {
  const inMemory = getRoomExpirationMetadata(room);
  let expiresAt: string | null = inMemory?.expiresAt ?? null;
  let durationMinutes: number | null = inMemory?.durationMinutes ?? null;

  const tokenExpiresAt = verifyRoomExpiryToken(room, expToken);
  if (!expiresAt && tokenExpiresAt) {
    expiresAt = tokenExpiresAt;
  }

  // Check Supabase if configured (ignore errors gracefully if unreachable or columns absent)
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  if (!expiresAt && supabaseConfigured) {
    try {
      const query = supabase.from('meetings').select('*');
      const { data } = isUuidFormat(room)
        ? await query.eq('id', room).maybeSingle()
        : await query.eq('code', room).maybeSingle();
      if (data) {
        const record = data as Record<string, unknown>;
        if (typeof record.expires_at === 'string' && record.expires_at) {
          expiresAt = record.expires_at;
        }
        if (typeof record.duration_minutes === 'number') {
          durationMinutes = record.duration_minutes;
        }
      }
    } catch {
      // Non-fatal
    }
  }

  return {
    expired: isTimestampExpired(expiresAt),
    expiresAt,
    durationMinutes,
    metadata: inMemory,
  };
}
