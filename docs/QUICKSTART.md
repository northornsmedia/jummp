# JUMMP Developer Quickstart

Get up and running with the JUMMP Developer API in under 5 minutes.

## 1. Configure Environment Variables

Set these variables in `.env.local` (or your Vercel project settings):

```env
MEETING_TOKEN_SECRET=replace-with-at-least-24-random-characters
JUMMP_DEVELOPER_API_KEY=your-secret-developer-api-key

# Optional: Supabase persistence & realtime
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Optional: LiveKit SFU (falls back to WebRTC P2P when omitted)
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
NEXT_PUBLIC_LIVEKIT_URL=wss://your-project.livekit.cloud
```

## 2. Verify Service Health

```bash
curl https://jummp.live/api/v1/health
```

## 3. Create a Room

```bash
curl -X POST "https://jummp.live/api/v1/rooms" \
  -H "Authorization: Bearer $JUMMP_DEVELOPER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Team Standup",
    "hostName": "Alex",
    "webinarMode": false
  }'
```

## 4. Issue a Participant Token

```bash
curl -X POST "https://jummp.live/api/v1/tokens" \
  -H "Authorization: Bearer $JUMMP_DEVELOPER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "room": "jmp-xxxxxxxxxxxx",
    "name": "Sarah",
    "role": "admitted",
    "includeLiveKitToken": true
  }'
```

## 5. Embed in Your App

```html
<iframe
  src="https://jummp.live/meet/jmp-xxxxxxxxxxxx?embed=1"
  width="100%"
  height="700"
  allow="camera; microphone; display-capture; fullscreen; autoplay"
  style="border: 0; border-radius: 16px;"
  allowfullscreen
></iframe>
```

## Interactive Tools

- **Developer Portal:** `/developers`
- **Full Documentation:** `/docs`
- **OpenAPI 3.1 Spec:** `/api/v1/openapi.json`
