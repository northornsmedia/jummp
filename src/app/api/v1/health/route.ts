import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const livekitConfigured = Boolean(
    process.env.LIVEKIT_API_KEY &&
      process.env.LIVEKIT_API_SECRET &&
      process.env.NEXT_PUBLIC_LIVEKIT_URL
  );
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const signingConfigured = Boolean(
    (process.env.MEETING_TOKEN_SECRET && process.env.MEETING_TOKEN_SECRET.length >= 24) ||
      (process.env.LIVEKIT_API_SECRET && process.env.LIVEKIT_API_SECRET.length >= 24)
  );
  const developerKeyRequired = Boolean(
    process.env.JUMMP_DEVELOPER_API_KEY || process.env.DEVELOPER_API_KEY
  );

  return NextResponse.json({
    status: 'ok',
    service: 'jummp-api',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    capabilities: {
      mediaTransport: livekitConfigured ? 'livekit_sfu' : 'webrtc_p2p',
      livekitConfigured,
      supabaseConfigured,
      signingConfigured,
      developerKeyRequired,
    },
  });
}
