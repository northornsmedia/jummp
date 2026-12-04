import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createMeetingCapability, createMeetingId } from '@/lib/meetingAuth';
import { getPublicBaseUrl, verifyDeveloperApiKey } from '@/lib/developerAuth';
import { generateHostPassword, saveRoomHostSecret } from '@/lib/hostPassword';
import {
  createRoomExpiryToken,
  getRoomExpirationMetadata,
  isTimestampExpired,
  saveRoomExpirationMetadata,
} from '@/lib/roomExpiration';
import {
  createOrGetMeeting,
  setMeetingWebinarMode,
  supabase,
} from '@/lib/supabaseClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export async function GET(req: NextRequest) {
  const auth = verifyDeveloperApiKey(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.reason }, { status: 401 });
  }

  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '20');
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 20;
  const statusFilter = req.nextUrl.searchParams.get('status');

  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!supabaseConfigured) {
    return NextResponse.json({
      authMode: auth.mode,
      persisted: false,
      rooms: [],
      message: 'Supabase persistence is not configured; rooms are ephemeral.',
    });
  }

  let query = supabase
    .from('meetings')
    .select(
      'id, code, title, host_name, status, scheduled_at, is_locked, active_participants_count, created_at, last_activity_at, ended_at'
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (statusFilter && ['scheduled', 'active', 'ended', 'expired'].includes(statusFilter)) {
    query = query.eq('status', statusFilter);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({
      authMode: auth.mode,
      persisted: false,
      count: 0,
      rooms: [],
      warning: `Supabase query failed: ${error.message}`,
    });
  }

  const baseUrl = getPublicBaseUrl(req);
  const rooms = (data || []).map((row) => {
    const meta = getRoomExpirationMetadata(row.code);
    const record = row as Record<string, unknown>;
    const expiresAt =
      (typeof record.expires_at === 'string' ? record.expires_at : null) ??
      meta?.expiresAt ??
      null;
    const durationMinutes =
      (typeof record.duration_minutes === 'number' ? record.duration_minutes : null) ??
      meta?.durationMinutes ??
      null;
    const expired = row.status === 'expired' || isTimestampExpired(expiresAt);
    const effectiveStatus = expired ? 'expired' : row.status;

    return {
      id: row.id,
      room: row.code,
      slug: row.code,
      title: row.title,
      hostName: row.host_name,
      status: effectiveStatus,
      isActive: !expired && row.status === 'active',
      expired,
      webinarMode: Boolean(row.is_locked),
      scheduledAt: row.scheduled_at ?? null,
      durationMinutes,
      expiresAt,
      activeParticipantsCount: row.active_participants_count ?? 0,
      joinUrl: `${baseUrl}/meet/${row.code}`,
      embedUrl: `${baseUrl}/meet/${row.code}?embed=1`,
      createdAt: row.created_at,
      lastActivityAt: row.last_activity_at,
      endedAt: row.ended_at,
    };
  });

  return NextResponse.json({
    authMode: auth.mode,
    persisted: true,
    count: rooms.length,
    rooms,
  });
}

export async function POST(req: NextRequest) {
  const auth = verifyDeveloperApiKey(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.reason }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    const text = await req.text();
    if (text.trim()) {
      body = JSON.parse(text);
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 120)
      : 'JUMMP Meeting';
  const hostName =
    typeof body.hostName === 'string' && body.hostName.trim()
      ? body.hostName.trim().slice(0, 80)
      : 'API Host';
  const webinarMode = Boolean(body.webinarMode);

  let scheduledAt: string | undefined;
  if (typeof body.scheduledAt === 'string' && body.scheduledAt.trim()) {
    const parsed = new Date(body.scheduledAt.trim());
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json(
        { error: 'Invalid scheduledAt timestamp; expected ISO-8601 date-time string.' },
        { status: 400 }
      );
    }
    scheduledAt = parsed.toISOString();
  }

  let durationMinutes: number | undefined;
  if (body.durationMinutes !== undefined && body.durationMinutes !== null) {
    const num = Number(body.durationMinutes);
    if (!Number.isFinite(num) || num <= 0) {
      return NextResponse.json(
        { error: 'Invalid durationMinutes; expected a positive number.' },
        { status: 400 }
      );
    }
    durationMinutes = num;
  }

  let expiresAt: string | undefined;
  if (typeof body.expiresAt === 'string' && body.expiresAt.trim()) {
    const parsed = new Date(body.expiresAt.trim());
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json(
        { error: 'Invalid expiresAt timestamp; expected ISO-8601 date-time string.' },
        { status: 400 }
      );
    }
    expiresAt = parsed.toISOString();
  } else if (durationMinutes !== undefined) {
    const baseMs = scheduledAt ? Date.parse(scheduledAt) : Date.now();
    expiresAt = new Date(baseMs + durationMinutes * 60000).toISOString();
  }

  const requestedSlug =
    typeof body.slug === 'string' && body.slug.trim() ? sanitizeSlug(body.slug) : '';

  try {
    const supabaseConfigured = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    let room = requestedSlug || createMeetingId();

    if (requestedSlug && supabaseConfigured) {
      const { data: existing } = await supabase
        .from('meetings')
        .select('id')
        .eq('code', requestedSlug)
        .maybeSingle();

      if (existing) {
        const suffix = randomBytes(2).toString('hex');
        room = `${requestedSlug.slice(0, 59)}-${suffix}`;
      }
    }

    const participantId = crypto.randomUUID();
    const hostToken = createMeetingCapability(room, 'host', participantId, hostName);
    const hostPassword = generateHostPassword(room);
    saveRoomHostSecret(room, hostPassword, hostToken);
    const baseUrl = getPublicBaseUrl(req);
    const createdAt = new Date().toISOString();

    saveRoomExpirationMetadata({
      room,
      title,
      hostName,
      webinarMode,
      scheduledAt: scheduledAt ?? null,
      durationMinutes: durationMinutes ?? null,
      expiresAt: expiresAt ?? null,
      createdAt,
    });

    const expToken = expiresAt ? createRoomExpiryToken(room, expiresAt) : undefined;
    const joinUrl = expToken
      ? `${baseUrl}/meet/${room}?exp=${encodeURIComponent(expToken)}`
      : `${baseUrl}/meet/${room}`;
    const embedUrl = expToken
      ? `${baseUrl}/meet/${room}?embed=1&exp=${encodeURIComponent(expToken)}`
      : `${baseUrl}/meet/${room}?embed=1`;

    let persisted = false;
    let dbCreatedAt: string | undefined;
    let dbStatus: string = scheduledAt ? 'scheduled' : 'active';

    if (supabaseConfigured) {
      const dbRoom = await createOrGetMeeting(room, hostName, title, scheduledAt);
      if (dbRoom) {
        persisted = true;
        dbCreatedAt = dbRoom.created_at;
        dbStatus = dbRoom.status;
        if (webinarMode) {
          await setMeetingWebinarMode(room, true).catch(() => false);
        }
      }
    }

    const expired = isTimestampExpired(expiresAt);

    return NextResponse.json(
      {
        authMode: auth.mode,
        room,
        slug: room,
        title,
        hostName,
        status: expired ? 'expired' : dbStatus,
        expired,
        webinarMode,
        scheduledAt: scheduledAt ?? null,
        durationMinutes: durationMinutes ?? null,
        expiresAt: expiresAt ?? null,
        ...(expToken ? { expToken } : {}),
        persisted,
        participantId,
        hostToken,
        hostPassword,
        joinUrl,
        embedUrl,
        createdAt: dbCreatedAt || createdAt,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Developer API room creation failed:', error);
    return NextResponse.json(
      { error: 'Meeting token signing secret is not configured on the server' },
      { status: 503 }
    );
  }
}
