import { NextRequest, NextResponse } from 'next/server';
import { getPublicBaseUrl, verifyDeveloperApiKey } from '@/lib/developerAuth';
import { verifyMeetingCapability } from '@/lib/meetingAuth';
import { resolveRoomExpiration } from '@/lib/roomExpiration';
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
  const expParam = req.nextUrl.searchParams.get('exp');
  const expInfo = await resolveRoomExpiration(roomId, expParam);

  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!supabaseConfigured) {
    return NextResponse.json({
      authMode: auth.mode,
      room: roomId,
      slug: roomId,
      title: expInfo.metadata?.title ?? 'JUMMP Meeting',
      hostName: expInfo.metadata?.hostName ?? null,
      webinarMode: expInfo.metadata?.webinarMode ?? false,
      persisted: false,
      exists: Boolean(expInfo.metadata || expInfo.expiresAt),
      status: expInfo.expired ? 'expired' : 'active',
      isActive: !expInfo.expired,
      expired: expInfo.expired,
      scheduledAt: expInfo.metadata?.scheduledAt ?? null,
      durationMinutes: expInfo.durationMinutes,
      expiresAt: expInfo.expiresAt,
      joinUrl: `${baseUrl}/meet/${roomId}`,
      embedUrl: `${baseUrl}/meet/${roomId}?embed=1`,
      createdAt: expInfo.metadata?.createdAt ?? null,
    });
  }

  const status = await checkMeetingStatus(roomId);
  if (!status.exists || !status.meeting) {
    if (expInfo.metadata || expInfo.expiresAt) {
      return NextResponse.json({
        authMode: auth.mode,
        persisted: false,
        room: roomId,
        slug: roomId,
        title: expInfo.metadata?.title ?? 'JUMMP Meeting',
        hostName: expInfo.metadata?.hostName ?? null,
        webinarMode: expInfo.metadata?.webinarMode ?? false,
        status: expInfo.expired ? 'expired' : 'active',
        isActive: !expInfo.expired,
        expired: expInfo.expired,
        scheduledAt: expInfo.metadata?.scheduledAt ?? null,
        durationMinutes: expInfo.durationMinutes,
        expiresAt: expInfo.expiresAt,
        joinUrl: `${baseUrl}/meet/${roomId}`,
        embedUrl: `${baseUrl}/meet/${roomId}?embed=1`,
        createdAt: expInfo.metadata?.createdAt ?? null,
      });
    }
    return NextResponse.json({ error: 'Room not found', room: roomId }, { status: 404 });
  }

  const m = status.meeting;
  const expired = expInfo.expired || status.isExpired || m.status === 'expired';
  const effectiveStatus = expired ? 'expired' : m.status;

  return NextResponse.json({
    authMode: auth.mode,
    persisted: true,
    id: m.id,
    room: m.code,
    slug: m.code,
    title: m.title,
    hostName: m.host_name,
    status: effectiveStatus,
    isActive: !expired && status.isActive,
    isEnded: status.isEnded,
    isExpired: expired,
    expired,
    daysInactive: status.daysInactive,
    webinarMode: Boolean(m.is_locked),
    scheduledAt: m.scheduled_at ?? expInfo.metadata?.scheduledAt ?? null,
    durationMinutes: expInfo.durationMinutes,
    expiresAt: expInfo.expiresAt,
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
