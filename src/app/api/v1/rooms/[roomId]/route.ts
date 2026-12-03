import { NextRequest, NextResponse } from 'next/server';
import { getPublicBaseUrl, verifyDeveloperApiKey } from '@/lib/developerAuth';
import { verifyMeetingCapability } from '@/lib/meetingAuth';
import { checkMeetingStatus, endMeeting } from '@/lib/supabaseClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: { roomId: string } }
) {
  const auth = verifyDeveloperApiKey(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.reason }, { status: 401 });
  }

  const roomId = context.params.roomId?.trim();
  if (!roomId) {
    return NextResponse.json({ error: 'Missing roomId parameter' }, { status: 400 });
  }

  const baseUrl = getPublicBaseUrl(req);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!supabaseConfigured) {
    return NextResponse.json({
      authMode: auth.mode,
      room: roomId,
      slug: roomId,
      persisted: false,
      exists: null,
      scheduledAt: null,
      joinUrl: `${baseUrl}/meet/${roomId}`,
      embedUrl: `${baseUrl}/meet/${roomId}?embed=1`,
      message: 'Supabase persistence is not configured; returning stateless room links.',
    });
  }

  const status = await checkMeetingStatus(roomId);
  if (!status.exists || !status.meeting) {
    return NextResponse.json({ error: 'Room not found', room: roomId }, { status: 404 });
  }

  const m = status.meeting;
  return NextResponse.json({
    authMode: auth.mode,
    persisted: true,
    id: m.id,
    room: m.code,
    slug: m.code,
    title: m.title,
    hostName: m.host_name,
    status: m.status,
    isActive: status.isActive,
    isEnded: status.isEnded,
    isExpired: status.isExpired,
    daysInactive: status.daysInactive,
    webinarMode: Boolean(m.is_locked),
    scheduledAt: m.scheduled_at ?? null,
    activeParticipantsCount: m.active_participants_count ?? 0,
    joinUrl: `${baseUrl}/meet/${m.code}`,
    embedUrl: `${baseUrl}/meet/${m.code}?embed=1`,
    createdAt: m.created_at,
    lastActivityAt: m.last_activity_at,
    endedAt: m.ended_at,
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: { roomId: string } }
) {
  const roomId = context.params.roomId?.trim();
  if (!roomId) {
    return NextResponse.json({ error: 'Missing roomId parameter' }, { status: 400 });
  }

  const keyAuth = verifyDeveloperApiKey(req, { requireStrictKey: true });
  let hostToken: string | undefined;

  if (!keyAuth.authorized) {
    try {
      const body = await req.json();
      hostToken = typeof body?.hostToken === 'string' ? body.hostToken : undefined;
    } catch {
      // No JSON body provided
    }
    const hostClaim = verifyMeetingCapability(hostToken, roomId, 'host');
    if (!hostClaim) {
      return NextResponse.json(
        {
          error:
            'Unauthorized: Provide a valid Developer API key or a hostToken for this room.',
        },
        { status: 401 }
      );
    }
  }

  await endMeeting(roomId);
  return NextResponse.json({
    success: true,
    room: roomId,
    status: 'ended',
    endedAt: new Date().toISOString(),
  });
}
