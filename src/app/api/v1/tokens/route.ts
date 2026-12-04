import { NextRequest, NextResponse } from 'next/server';
import { AccessToken } from 'livekit-server-sdk';
import { verifyDeveloperApiKey } from '@/lib/developerAuth';
import { verifyRoomHostPassword } from '@/lib/hostPassword';
import { resolveRoomExpiration } from '@/lib/roomExpiration';
import { createMeetingCapability, verifyMeetingCapability } from '@/lib/meetingAuth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = verifyDeveloperApiKey(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.reason }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const room = typeof body.room === 'string' ? body.room.trim() : '';
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const role = body.role === 'host' ? 'host' : 'admitted';
  const participantId =
    typeof body.participantId === 'string' && body.participantId.trim()
      ? body.participantId.trim().slice(0, 80)
      : crypto.randomUUID();
  const includeLiveKitToken = Boolean(body.includeLiveKitToken);
  const canPublish = typeof body.canPublish === 'boolean' ? body.canPublish : true;

  if (!room || !name) {
    return NextResponse.json(
      { error: 'Missing required fields: room and name' },
      { status: 400 }
    );
  }

  const expToken =
    (typeof body.exp === 'string' ? body.exp : null) ||
    req.nextUrl.searchParams.get('exp');
  const expInfo = await resolveRoomExpiration(room, expToken);
  if (expInfo.expired) {
    return NextResponse.json(
      { error: 'This room is no longer available' },
      { status: 410 }
    );
  }

  // In sandbox mode (no JUMMP_DEVELOPER_API_KEY configured), issuing a host token requires an existing hostToken or valid hostPassword
  const providedHostPassword =
    typeof body.hostPassword === 'string' ? body.hostPassword.trim() : undefined;

  if (providedHostPassword && !verifyRoomHostPassword(room, providedHostPassword)) {
    return NextResponse.json({ error: 'Invalid host password' }, { status: 401 });
  }

  if (auth.mode === 'sandbox' && role === 'host') {
    const hostToken = typeof body.hostToken === 'string' ? body.hostToken : undefined;
    const hasValidHostAuth =
      verifyMeetingCapability(hostToken, room, 'host') ||
      (providedHostPassword ? verifyRoomHostPassword(room, providedHostPassword) : false);
    if (!hasValidHostAuth) {
      return NextResponse.json(
        {
          error:
            'Issuing a host token in sandbox mode requires hostPassword, an existing hostToken for that room, or a configured JUMMP_DEVELOPER_API_KEY.',
        },
        { status: 403 }
      );
    }
  }

  try {
    const capabilityToken = createMeetingCapability(room, role, participantId, name);
    let livekit: {
      configured: boolean;
      token?: string;
      url?: string;
    } | undefined;

    if (includeLiveKitToken) {
      const apiKey = process.env.LIVEKIT_API_KEY;
      const apiSecret = process.env.LIVEKIT_API_SECRET;
      const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;

      if (apiKey && apiSecret && livekitUrl) {
        const at = new AccessToken(apiKey, apiSecret, {
          identity: participantId,
          name,
          ttl: '2h',
        });
        at.addGrant({
          room,
          roomJoin: true,
          canPublish: role === 'host' ? true : canPublish,
          canPublishSources: role === 'host' || canPublish ? undefined : [],
          canSubscribe: true,
          canPublishData: true,
        });
        livekit = {
          configured: true,
          token: await at.toJwt(),
          url: livekitUrl,
        };
      } else {
        livekit = { configured: false };
      }
    }

    return NextResponse.json({
      authMode: auth.mode,
      room,
      participantId,
      name,
      role,
      token: capabilityToken,
      ...(livekit ? { livekit } : {}),
      issuedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Token issuance failed:', error);
    return NextResponse.json(
      { error: 'Meeting token signing secret is not configured on the server' },
      { status: 503 }
    );
  }
}
