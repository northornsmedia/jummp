import { NextRequest, NextResponse } from 'next/server';
import { AccessToken } from 'livekit-server-sdk';
import { createMeetingCapability } from '@/lib/meetingAuth';
import { verifyRoomHostPassword } from '@/lib/hostPassword';
import { resolveRoomExpiration } from '@/lib/roomExpiration';

export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  context: { params: { roomId: string } }
) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const roomFromParam = context.params.roomId?.trim() || '';
  const roomFromBody = typeof body.room === 'string' ? body.room.trim() : '';
  const room = roomFromBody || roomFromParam;

  const hostPassword =
    typeof body.hostPassword === 'string' ? body.hostPassword.trim() : '';
  const name =
    typeof body.name === 'string' && body.name.trim()
      ? body.name.trim().slice(0, 80)
      : 'Host';

  if (!room || !hostPassword) {
    return NextResponse.json(
      { error: 'Missing required fields: room and hostPassword' },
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

  if (!verifyRoomHostPassword(room, hostPassword)) {
    return NextResponse.json(
      { error: 'Invalid host password' },
      { status: 401 }
    );
  }

  try {
    const participantId = crypto.randomUUID();
    const hostToken = createMeetingCapability(room, 'host', participantId, name);

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;

    let livekit: {
      configured: boolean;
      token?: string;
      url?: string;
    } = { configured: false };

    if (apiKey && apiSecret && livekitUrl) {
      const at = new AccessToken(apiKey, apiSecret, {
        identity: participantId,
        name,
        ttl: '2h',
      });
      at.addGrant({
        room,
        roomJoin: true,
        roomAdmin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      });
      livekit = {
        configured: true,
        token: await at.toJwt(),
        url: livekitUrl,
      };
    }

    return NextResponse.json({
      valid: true,
      role: 'host',
      room,
      participantId,
      name,
      hostToken,
      livekit,
    });
  } catch (error) {
    console.error('Host password verification failed:', error);
    return NextResponse.json(
      { error: 'Meeting service is not configured' },
      { status: 503 }
    );
  }
}
