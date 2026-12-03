# JUMMP Platform Architecture

## 1. Media & Signaling Pipeline

JUMMP supports two media transports seamlessly:

1. **LiveKit SFU (`livekit_sfu`)**: When `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `NEXT_PUBLIC_LIVEKIT_URL` are configured, `/api/livekit/token` mints scoped JWTs for participants. In **Webinar Mode**, non-host attendees receive `canPublish: false` and `canPublishSources: []` until a host approves them via `POST /api/livekit/permission`.
2. **WebRTC P2P (`webrtc_p2p`)**: When LiveKit credentials are omitted, `/api/livekit/token` returns `{ configured: false, mode: "p2p" }` and clients establish direct peer-to-peer WebRTC connections coordinated over Supabase Realtime Broadcast channels.

## 2. Cryptographic Capability Model

`src/lib/meetingAuth.ts` signs all room capabilities using HMAC-SHA256 (`MEETING_TOKEN_SECRET` or `LIVEKIT_API_SECRET`):

- **`host` scope**: 30-day TTL. Grants room admission control, co-host promotion, webinar media approval, and room termination.
- **`admitted` scope**: 12-hour TTL. Bound to `room`, `participantId`, and `name`.

## 3. Room Lifecycle & Persistence

- Rooms are identified by cryptographically random `jmp-<base64url>` codes.
- Active/ended state is tracked in Supabase (`meetings` table) via `POST /api/meet/heartbeat` (`rpc_heartbeat`) and LiveKit webhooks (`POST /api/livekit/webhook`).
- Ended rooms accessed within 30 days automatically reactivate; rooms inactive for >30 days prompt for 1-click reopening.
