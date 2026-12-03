# JUMMP REST API & Webhook Reference

Base URL: `https://jummp.live` (or your self-hosted / Vercel deployment URL).
Machine-readable OpenAPI 3.1.0 specification: `GET /api/v1/openapi.json`.

## Authentication

Pass your `JUMMP_DEVELOPER_API_KEY` using either header:

- `Authorization: Bearer <KEY>`
- `x-api-key: <KEY>`

If `JUMMP_DEVELOPER_API_KEY` is not set on the server, non-destructive `/api/v1/*` endpoints run in `sandbox` mode.

---

## System Endpoints

### `GET /api/v1/health`
Returns service status, version, and active capabilities (`livekit_sfu` vs `webrtc_p2p`, Supabase, token signing).

### `GET /api/v1/openapi.json`
Returns the OpenAPI 3.1.0 JSON schema for all Developer v1, Meet, and LiveKit endpoints.

---

## Rooms

### `POST /api/v1/rooms`
Creates a new meeting or webinar room and returns `room`, `hostToken`, `joinUrl`, and `embedUrl`.

**Request Body:**
```json
{
  "title": "Q4 Townhall",
  "hostName": "Alex Rivera",
  "webinarMode": true,
  "scheduledAt": "2026-12-10T15:00:00Z"
}
```

### `GET /api/v1/rooms`
Lists recent rooms from Supabase. Query params: `limit` (1–100, default 20), `status` (`scheduled | active | ended | expired`).

### `GET /api/v1/rooms/{roomId}`
Inspects a room's lifecycle state, `webinarMode`, `activeParticipantsCount`, `daysInactive`, and URLs.

### `DELETE /api/v1/rooms/{roomId}`
Ends a room in Supabase. Requires a strict `JUMMP_DEVELOPER_API_KEY` or `{ "hostToken": "..." }` in the request body.

---

## Tokens

### `POST /api/v1/tokens`
Issues an HMAC-SHA256 capability token (`v1.<payload>.<sig>`) and optionally a LiveKit SFU JWT (`includeLiveKitToken: true`).

**Request Body:**
```json
{
  "room": "jmp-xxxxxxxxxxxx",
  "name": "Sarah K.",
  "role": "admitted",
  "includeLiveKitToken": true,
  "canPublish": true
}
```

---

## Meet & LiveKit Internal Endpoints

- `POST /api/meet/session` — Create anonymous room + `hostToken` (`PATCH` verifies host, `PUT` admits guest)
- `POST /api/meet/heartbeat` — Update participant presence (`rpc_heartbeat` with 60s throttle)
- `POST /api/meet/promote` — Promote an admitted participant to co-host
- `POST /api/meet/event` / `PUT /api/meet/event` — Sign and verify host broadcast events
- `POST /api/livekit/token` — Exchange JUMMP capability credential for a LiveKit SFU JWT
- `POST /api/livekit/permission` — Enforce SFU permissions (`APPROVE_MEDIA`, `REVOKE_MEDIA`, `TOGGLE_WEBINAR_MODE`, `MUTE_ALL_ATTENDEES`, `STOP_ALL_ATTENDEES_VIDEO`)
- `POST /api/livekit/webhook` — Receive signed LiveKit webhooks (`room_started`, `room_finished`, `participant_joined`, `participant_left`)
