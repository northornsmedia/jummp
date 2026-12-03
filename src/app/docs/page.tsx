'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Copy,
  Check,
  Terminal,
  Code2,
  Key,
  Globe,
  Shield,
  ExternalLink,
  Cpu,
  BookOpen,
  AlertTriangle,
  FileJson,
  Radio,
  Search,
  ArrowRight,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ViewportIndicator from '@/components/common/ViewportIndicator';

interface EndpointDoc {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  summary: string;
  auth: string;
  requestBody?: string;
  responseExample: string;
}

const METHOD_BADGE: Record<EndpointDoc['method'], string> = {
  GET: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  POST: 'bg-blue-50 text-[#0b5cff] border-blue-200',
  PUT: 'bg-amber-50 text-amber-700 border-amber-200',
  PATCH: 'bg-purple-50 text-purple-700 border-purple-200',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function DocsPage() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const copyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const CodeBlock = ({
    id,
    label,
    code,
    colorClass = 'text-blue-300',
  }: {
    id: string;
    label: string;
    code: string;
    colorClass?: string;
  }) => (
    <div className="rounded-2xl bg-slate-950 text-slate-200 p-4 font-mono text-xs overflow-x-auto relative shadow-md">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-slate-400">
        <span className="flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5" /> {label}
        </span>
        <button
          type="button"
          onClick={() => copyCode(code, id)}
          className="hover:text-white flex items-center gap-1"
        >
          {copiedKey === id ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copiedKey === id ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className={`${colorClass} leading-relaxed`}>{code}</pre>
    </div>
  );

  const v1Endpoints: EndpointDoc[] = [
    {
      method: 'GET',
      path: '/api/v1/health',
      summary: 'Returns service health, media transport mode (livekit_sfu or webrtc_p2p), and database/signing readiness.',
      auth: 'Public',
      responseExample: `{
  "status": "ok",
  "service": "jummp-api",
  "version": "1.0.0",
  "timestamp": "2026-12-03T11:20:00.000Z",
  "capabilities": {
    "mediaTransport": "livekit_sfu",
    "livekitConfigured": true,
    "supabaseConfigured": true,
    "signingConfigured": true,
    "developerKeyRequired": true
  }
}`,
    },
    {
      method: 'POST',
      path: '/api/v1/rooms',
      summary: 'Creates a new JUMMP room (jmp-xxxx), issues a 30-day hostToken, and persists the room in Supabase if configured.',
      auth: 'Bearer / x-api-key (or Sandbox)',
      requestBody: `{
  "title": "Q4 Product Townhall",
  "hostName": "Alex Rivera",
  "webinarMode": true
}`,
      responseExample: `{
  "authMode": "api_key",
  "room": "jmp-9k2m4p8q1x7z",
  "title": "Q4 Product Townhall",
  "hostName": "Alex Rivera",
  "webinarMode": true,
  "persisted": true,
  "participantId": "6f3c8e20-...",
  "hostToken": "v1.eyJyb29tIjoi...",
  "joinUrl": "https://jummp.live/meet/jmp-9k2m4p8q1x7z",
  "embedUrl": "https://jummp.live/meet/jmp-9k2m4p8q1x7z?embed=1",
  "createdAt": "2026-12-03T11:20:00.000Z"
}`,
    },
    {
      method: 'GET',
      path: '/api/v1/rooms?limit=20&status=active',
      summary: 'Lists recent JUMMP rooms from Supabase with optional status filtering (scheduled, active, ended, expired).',
      auth: 'Bearer / x-api-key (or Sandbox)',
      responseExample: `{
  "authMode": "api_key",
  "persisted": true,
  "count": 1,
  "rooms": [
    {
      "id": "uuid",
      "room": "jmp-9k2m4p8q1x7z",
      "title": "Q4 Product Townhall",
      "hostName": "Alex Rivera",
      "status": "active",
      "webinarMode": true,
      "activeParticipantsCount": 42,
      "joinUrl": "https://jummp.live/meet/jmp-9k2m4p8q1x7z",
      "embedUrl": "https://jummp.live/meet/jmp-9k2m4p8q1x7z?embed=1"
    }
  ]
}`,
    },
    {
      method: 'GET',
      path: '/api/v1/rooms/{roomId}',
      summary: 'Inspects a specific room’s lifecycle status, inactivity days, webinar mode, and active participant count.',
      auth: 'Bearer / x-api-key (or Sandbox)',
      responseExample: `{
  "authMode": "api_key",
  "persisted": true,
  "room": "jmp-9k2m4p8q1x7z",
  "status": "active",
  "isActive": true,
  "isEnded": false,
  "isExpired": false,
  "daysInactive": 0,
  "webinarMode": true,
  "activeParticipantsCount": 42
}`,
    },
    {
      method: 'DELETE',
      path: '/api/v1/rooms/{roomId}',
      summary: 'Ends an active room in Supabase. Requires a strict Developer API key or a valid hostToken for that room.',
      auth: 'Strict API Key or hostToken',
      requestBody: `{
  "hostToken": "v1.eyJyb29tIjoi..."
}`,
      responseExample: `{
  "success": true,
  "room": "jmp-9k2m4p8q1x7z",
  "status": "ended",
  "endedAt": "2026-12-03T12:00:00.000Z"
}`,
    },
    {
      method: 'POST',
      path: '/api/v1/tokens',
      summary: 'Issues a signed capability token (admitted or host) and optionally mints a LiveKit SFU JWT with publish grants.',
      auth: 'Bearer / x-api-key (or Sandbox)',
      requestBody: `{
  "room": "jmp-9k2m4p8q1x7z",
  "name": "Sarah K.",
  "role": "admitted",
  "includeLiveKitToken": true,
  "canPublish": true
}`,
      responseExample: `{
  "authMode": "api_key",
  "room": "jmp-9k2m4p8q1x7z",
  "participantId": "3d1a9c12-...",
  "name": "Sarah K.",
  "role": "admitted",
  "token": "v1.eyJyb29tIjoi...",
  "livekit": {
    "configured": true,
    "token": "eyJhbGciOiJIUzI1NiJ9...",
    "url": "wss://your-project.livekit.cloud"
  },
  "issuedAt": "2026-12-03T11:21:00.000Z"
}`,
    },
  ];

  const internalEndpoints: EndpointDoc[] = [
    {
      method: 'POST',
      path: '/api/meet/session',
      summary: 'Creates an anonymous room ID and hostToken. PATCH verifies a hostToken; PUT admits a guest.',
      auth: 'Public (POST) / hostToken (PATCH, PUT)',
      responseExample: `{ "room": "jmp-a1b2c3d4e5f6", "hostToken": "v1...." }`,
    },
    {
      method: 'POST',
      path: '/api/meet/heartbeat',
      summary: 'Updates participant presence in Supabase via rpc_heartbeat with 60s write throttling for non-destructive pings.',
      auth: 'Capability token (host or admitted)',
      responseExample: `{ "success": true, "activeParticipantsCount": 5 }`,
    },
    {
      method: 'POST',
      path: '/api/meet/promote',
      summary: 'Promotes an admitted participant to co-host by issuing a new host-scoped capability token.',
      auth: 'hostToken',
      responseExample: `{ "success": true, "hostToken": "v1...." }`,
    },
    {
      method: 'POST',
      path: '/api/livekit/token',
      summary: 'Exchanges a JUMMP capability credential for a LiveKit JWT. Enforces canPublish: false for non-hosts in Webinar Mode.',
      auth: 'Capability token (host or admitted)',
      responseExample: `{ "configured": true, "mode": "livekit", "token": "eyJ...", "url": "wss://..." }`,
    },
    {
      method: 'POST',
      path: '/api/livekit/permission',
      summary: 'Server-side SFU control: APPROVE_MEDIA, REVOKE_MEDIA, TOGGLE_WEBINAR_MODE, MUTE_ALL_ATTENDEES, STOP_ALL_ATTENDEES_VIDEO.',
      auth: 'hostToken',
      responseExample: `{ "success": true, "action": "APPROVE_MEDIA", "kind": "both" }`,
    },
  ];

  const filteredV1 = v1Endpoints.filter(
    (e) =>
      !searchQuery.trim() ||
      e.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.summary.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const tocItems = [
    { id: 'overview', label: 'Architecture & Lifecycle' },
    { id: 'authentication', label: 'Authentication & Tokens' },
    { id: 'rest-api', label: 'REST API v1 Reference' },
    { id: 'internal-api', label: 'Meet & LiveKit Endpoints' },
    { id: 'livekit-sfu', label: 'LiveKit SFU & Webinar Mode' },
    { id: 'webhooks', label: 'Webhooks & Realtime Events' },
    { id: 'embedding', label: 'Secure Iframe Embedding' },
    { id: 'errors', label: 'Error Codes & Rate Limits' },
  ];

  return (
    <div className="min-h-screen bg-white text-[#0a0a0a] flex flex-col">
      <Navbar />

      <main className="flex-1 pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="py-8 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0b5cff] bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                <BookOpen className="w-3.5 h-3.5" />
                Full Developer Documentation
              </span>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[#00053d] mt-3">
                JUMMP API, LiveKit SFU &amp; Webhooks
              </h1>
              <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl">
                Complete technical reference for provisioning rooms, issuing cryptographic capability tokens, controlling Webinar Mode SFU permissions, and embedding JUMMP Meet.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/developers"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b5cff] hover:bg-[#0a75e7] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Terminal className="w-4 h-4" />
                Open API Explorer
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <a
                href="/api/v1/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
              >
                <FileJson className="w-4 h-4 text-[#0b5cff]" />
                OpenAPI 3.1 JSON
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>
            </div>
          </div>

          <div className="py-10 grid grid-cols-1 lg:grid-cols-4 gap-10">
            {/* Sidebar TOC */}
            <aside className="lg:col-span-1 space-y-2 text-sm sticky top-28 self-start hidden lg:block">
              <div className="text-xs font-bold uppercase text-slate-400 mb-3 tracking-wider">
                Documentation
              </div>
              {tocItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="block py-1.5 px-3 rounded-lg font-medium text-slate-700 hover:text-[#0b5cff] hover:bg-blue-50/60 transition-colors"
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-4 mt-4 border-t border-slate-100 space-y-1.5">
                <div className="text-xs font-bold uppercase text-slate-400 mb-2 tracking-wider">
                  Resources
                </div>
                <Link
                  href="/developers"
                  className="block py-1.5 px-3 rounded-lg font-medium text-[#0b5cff] hover:bg-blue-50"
                >
                  Interactive Playground →
                </Link>
                <a
                  href="/api/v1/openapi.json"
                  target="_blank"
                  rel="noreferrer"
                  className="block py-1.5 px-3 rounded-lg font-medium text-slate-600 hover:bg-slate-100"
                >
                  OpenAPI 3.1 Spec ↗
                </a>
              </div>
            </aside>

            {/* Main Docs Body */}
            <div className="lg:col-span-3 space-y-14 max-w-4xl">
              {/* 1. Overview */}
              <section id="overview" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-[#0b5cff]" />
                  Architecture &amp; Room Lifecycle
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  JUMMP combines <strong>Next.js App Router</strong> APIs, <strong>HMAC-SHA256 capability tokens</strong>, <strong>LiveKit SFU</strong> (with automatic native <strong>WebRTC P2P</strong> fallback), and <strong>Supabase Realtime</strong> broadcast channels.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                    <div className="text-xs font-bold text-[#0b5cff] uppercase">Room IDs</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1 font-mono">
                      jmp-xxxxxxxxxxxx
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Cryptographically random base64url room codes generated server-side.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                    <div className="text-xs font-bold text-[#0b5cff] uppercase">Perpetual Links</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1">
                      30-Day Activity Window
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Ended rooms reactivate automatically within 30 days; older rooms show a 1-click reopen prompt.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
                    <div className="text-xs font-bold text-[#0b5cff] uppercase">Media Transport</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1">
                      SFU + P2P Fallback
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Uses LiveKit SFU when configured, or seamlessly falls back to browser WebRTC P2P.
                    </p>
                  </div>
                </div>
              </section>

              {/* 2. Authentication */}
              <section id="authentication" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <Key className="w-5 h-5 text-[#0b5cff]" />
                  Authentication &amp; Capability Tokens
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  JUMMP uses two complementary security layers:
                </p>
                <ul className="list-disc pl-5 text-sm text-slate-600 space-y-2">
                  <li>
                    <strong>Developer API Key</strong> (<code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs text-[#0b5cff]">JUMMP_DEVELOPER_API_KEY</code>): Pass via{' '}
                    <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">Authorization: Bearer &lt;KEY&gt;</code> or{' '}
                    <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">x-api-key: &lt;KEY&gt;</code> on{' '}
                    <code className="font-mono text-xs">/api/v1/*</code> routes. When unset in local dev, non-destructive routes run in sandbox mode.
                  </li>
                  <li>
                    <strong>Meeting Capability Tokens</strong> (<code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs text-[#0b5cff]">v1.&lt;payload&gt;.&lt;sig&gt;</code>): Signed with{' '}
                    <code className="font-mono text-xs">MEETING_TOKEN_SECRET</code> (or <code className="font-mono text-xs">LIVEKIT_API_SECRET</code>) using HMAC-SHA256. Host tokens last <strong>30 days</strong>; admitted guest tokens last <strong>12 hours</strong>.
                  </li>
                </ul>

                <CodeBlock
                  id="auth-curl"
                  label="bash — Authenticated Request"
                  code={`curl -X POST "https://jummp.live/api/v1/rooms" \\
  -H "Authorization: Bearer $JUMMP_DEVELOPER_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"title": "Board Sync", "hostName": "Jordan"}'`}
                />
              </section>

              {/* 3. REST API v1 Reference */}
              <section id="rest-api" className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-[#0b5cff]" />
                    REST API v1 Reference
                  </h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter endpoints..."
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0b5cff]"
                    />
                  </div>
                </div>

                <div className="space-y-6">
                  {filteredV1.map((ep) => (
                    <div
                      key={`${ep.method}-${ep.path}`}
                      className="rounded-2xl border border-slate-200 p-5 space-y-4 bg-white shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-mono font-bold border ${METHOD_BADGE[ep.method]}`}
                          >
                            {ep.method}
                          </span>
                          <code className="text-sm font-mono font-bold text-slate-900">
                            {ep.path}
                          </code>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                          Auth: {ep.auth}
                        </span>
                      </div>

                      <p className="text-sm text-slate-600">{ep.summary}</p>

                      {ep.requestBody && (
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                            Request Body
                          </div>
                          <CodeBlock
                            id={`req-${ep.method}-${ep.path}`}
                            label="application/json"
                            code={ep.requestBody}
                            colorClass="text-amber-300"
                          />
                        </div>
                      )}

                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Response Example
                        </div>
                        <CodeBlock
                          id={`res-${ep.method}-${ep.path}`}
                          label="200 / 201 JSON"
                          code={ep.responseExample}
                          colorClass="text-emerald-300"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Internal Meet & LiveKit Endpoints */}
              <section id="internal-api" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <Radio className="w-5 h-5 text-[#0b5cff]" />
                  Meet &amp; LiveKit Endpoints
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  These endpoints power the JUMMP Meet client, host admission workflow, heartbeats, and server-side LiveKit SFU permission enforcement.
                </p>

                <div className="space-y-3">
                  {internalEndpoints.map((ep) => (
                    <div
                      key={ep.path}
                      className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${METHOD_BADGE[ep.method]}`}
                          >
                            {ep.method}
                          </span>
                          <code className="text-xs sm:text-sm font-mono font-bold text-slate-900">
                            {ep.path}
                          </code>
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                          {ep.auth}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600">{ep.summary}</p>
                      <pre className="text-[11px] font-mono bg-slate-950 text-emerald-300 p-2.5 rounded-lg overflow-x-auto">
                        {ep.responseExample}
                      </pre>
                    </div>
                  ))}
                </div>
              </section>

              {/* 5. LiveKit SFU & Webinar Mode */}
              <section id="livekit-sfu" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#0b5cff]" />
                  LiveKit SFU &amp; Webinar Mode
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  When Webinar Mode is enabled on a room (<code className="font-mono text-xs">is_locked = true</code>),{' '}
                  <code className="font-mono text-xs">/api/livekit/token</code> enforces{' '}
                  <code className="font-mono text-xs">canPublish: false</code> and{' '}
                  <code className="font-mono text-xs">canPublishSources: []</code> at the SFU token level for non-host attendees. Hosts can dynamically grant or revoke mic/camera publish rights via{' '}
                  <code className="font-mono text-xs">POST /api/livekit/permission</code>.
                </p>
                <CodeBlock
                  id="sfu-permission"
                  label="POST /api/livekit/permission"
                  code={`{
  "room": "jmp-9k2m4p8q1x7z",
  "hostToken": "v1.eyJyb29tIjoi...",
  "action": "APPROVE_MEDIA",
  "targetParticipantId": "3d1a9c12-...",
  "targetName": "Sarah K.",
  "kind": "both"
}`}
                  colorClass="text-amber-300"
                />
              </section>

              {/* 6. Webhooks & Realtime */}
              <section id="webhooks" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <Globe className="w-5 h-5 text-[#0b5cff]" />
                  Webhooks &amp; Supabase Realtime Events
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Point your LiveKit Cloud / Server webhook URL to{' '}
                  <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs text-[#0b5cff]">
                    https://your-domain.com/api/livekit/webhook
                  </code>
                  . Signatures are verified automatically using{' '}
                  <code className="font-mono text-xs">WebhookReceiver(LIVEKIT_API_KEY, LIVEKIT_API_SECRET)</code>, updating room status (<code className="font-mono text-xs">room_started</code>, <code className="font-mono text-xs">room_finished</code>) and participant presence in Supabase.
                </p>
                <CodeBlock
                  id="webhook-payload"
                  label="LiveKit Webhook JSON"
                  code={`{
  "event": "participant_joined",
  "createdAt": 1796296800,
  "room": { "name": "jmp-9k2m4p8q1x7z" },
  "participant": {
    "identity": "3d1a9c12-...",
    "name": "Sarah K."
  }
}`}
                  colorClass="text-emerald-300"
                />
              </section>

              {/* 7. Secure Iframe Embedding */}
              <section id="embedding" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#0b5cff]" />
                  Secure Iframe Embedding
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Embed any JUMMP room inside your SaaS dashboard, LMS, or customer portal using the{' '}
                  <code className="font-mono text-xs">embedUrl</code> returned by{' '}
                  <code className="font-mono text-xs">POST /api/v1/rooms</code>. Always include{' '}
                  <code className="font-mono text-xs">camera; microphone; display-capture; fullscreen</code> in the{' '}
                  <code className="font-mono text-xs">allow</code> attribute.
                </p>
                <CodeBlock
                  id="iframe-embed"
                  label="HTML Snippet"
                  code={`<iframe
  src="https://jummp.live/meet/jmp-9k2m4p8q1x7z?embed=1"
  width="100%"
  height="700"
  allow="camera; microphone; display-capture; fullscreen; autoplay"
  style="border: 0; border-radius: 16px;"
  allowfullscreen
></iframe>`}
                  colorClass="text-amber-300"
                />
              </section>

              {/* 8. Error Codes & Rate Limits */}
              <section id="errors" className="space-y-4">
                <h2 className="text-2xl font-bold text-[#00053d] flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#0b5cff]" />
                  Error Codes &amp; Rate Limits
                </h2>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold">Meaning</th>
                        <th className="py-3 px-4 font-bold">Resolution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      <tr>
                        <td className="py-3 px-4 font-mono font-bold">400</td>
                        <td className="py-3 px-4">Bad Request</td>
                        <td className="py-3 px-4">Check required JSON fields (`room`, `name`, valid JSON).</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-mono font-bold">401</td>
                        <td className="py-3 px-4">Unauthorized</td>
                        <td className="py-3 px-4">Missing or invalid `Authorization: Bearer` / `x-api-key` or expired token.</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-mono font-bold">403</td>
                        <td className="py-3 px-4">Forbidden</td>
                        <td className="py-3 px-4">Action requires host capability or valid webhook signature.</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-mono font-bold">404</td>
                        <td className="py-3 px-4">Not Found</td>
                        <td className="py-3 px-4">Room code does not exist in Supabase.</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 font-mono font-bold">503</td>
                        <td className="py-3 px-4">Service Unavailable</td>
                        <td className="py-3 px-4">Configure `MEETING_TOKEN_SECRET` (min 24 chars) on the server.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <ViewportIndicator />
    </div>
  );
}
