import { NextRequest, NextResponse } from 'next/server';
import { createMeetingCapability, createMeetingId } from '@/lib/meetingAuth';
import { getPublicBaseUrl, verifyDeveloperApiKey } from '@/lib/developerAuth';
import {
  createOrGetMeeting,
  setMeetingWebinarMode,
  supabase,
} from '@/lib/supabaseClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
    .select('id, code, title, host_name, status, is_locked, active_participants_count, created_at, last_activity_at, ended_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (statusFilter && ['scheduled', 'active', 'ended', 'expired'].includes(statusFilter)) {
    query = query.eq('status', statusFilter);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: 'Unable to list rooms' }, { status: 500 });
  }

  const baseUrl = getPublicBaseUrl(req);
  const rooms = (data || []).map((row) => ({
    id: row.id,
    room: row.code,
    title: row.title,
    hostName: row.host_name,
    status: row.status,
    webinarMode: Boolean(row.is_locked),
    activeParticipantsCount: row.active_participants_count ?? 0,
    joinUrl: `${baseUrl}/meet/${row.code}`,
    embedUrl: `${baseUrl}/meet/${row.code}?embed=1`,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
    endedAt: row.ended_at,
  }));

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
  const scheduledAt =
    typeof body.scheduledAt === 'string' && body.scheduledAt.trim()
      ? body.scheduledAt.trim()
      : undefined;

  try {
    const room = createMeetingId();
    const participantId = crypto.randomUUID();
    const hostToken = createMeetingCapability(room, 'host', participantId, hostName);
    const baseUrl = getPublicBaseUrl(req);

    const supabaseConfigured = Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    let persisted = false;
    if (supabaseConfigured) {
      const dbRoom = await createOrGetMeeting(room, hostName, title, scheduledAt);
      if (dbRoom) {
        persisted = true;
        if (webinarMode) {
          await setMeetingWebinarMode(room, true).catch(() => false);
        }
      }
    }

    return NextResponse.json(
      {
        authMode: auth.mode,
        room,
        title,
        hostName,
        webinarMode,
        persisted,
        participantId,
        hostToken,
        joinUrl: `${baseUrl}/meet/${room}`,
        embedUrl: `${baseUrl}/meet/${room}?embed=1`,
        createdAt: new Date().toISOString(),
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
