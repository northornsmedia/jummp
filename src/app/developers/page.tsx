'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Terminal,
  Code2,
  BookOpen,
  FileJson,
  Play,
  Copy,
  Check,
  Shield,
  Video,
  Globe,
  Cpu,
  Key,
  ArrowRight,
  ExternalLink,
  Layers,
  Zap,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ViewportIndicator from '@/components/common/ViewportIndicator';

interface HealthPayload {
  status: string;
  version: string;
  capabilities: {
    mediaTransport: string;
    livekitConfigured: boolean;
    supabaseConfigured: boolean;
    signingConfigured: boolean;
    developerKeyRequired: boolean;
  };
}

type PlaygroundTab = 'create-room' | 'issue-token' | 'list-rooms';
type LangTab = 'curl' | 'typescript' | 'python' | 'iframe';

export default function DevelopersPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [playgroundTab, setPlaygroundTab] = useState<PlaygroundTab>('create-room');
  const [apiKey, setApiKey] = useState('');
  const [roomTitle, setRoomTitle] = useState('Developer Demo Room');
  const [hostName, setHostName] = useState('Alex Rivera');
  const [webinarMode, setWebinarMode] = useState(false);

  const [tokenRoom, setTokenRoom] = useState('');
  const [tokenName, setTokenName] = useState('Sarah K.');
  const [tokenRole, setTokenRole] = useState<'admitted' | 'host'>('admitted');
  const [includeLiveKit, setIncludeLiveKit] = useState(true);

  const [running, setRunning] = useState(false);
  const [apiResponse, setApiResponse] = useState<string>('');
  const [apiStatus, setApiStatus] = useState<number | null>(null);
  const [createdRoomCode, setCreatedRoomCode] = useState<string | null>(null);

  const [langTab, setLangTab] = useState<LangTab>('curl');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Health check failed'))))
      .then((data: HealthPayload) => setHealth(data))
      .catch(() => setHealthError(true));
  }, []);

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const runPlayground = async () => {
    setRunning(true);
    setApiResponse('');
    setApiStatus(null);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }

    try {
      let res: Response;
      if (playgroundTab === 'create-room') {
        res = await fetch('/api/v1/rooms', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title: roomTitle,
            hostName,
            webinarMode,
          }),
        });
      } else if (playgroundTab === 'issue-token') {
        res = await fetch('/api/v1/tokens', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            room: tokenRoom || createdRoomCode || 'jmp-demo-room',
            name: tokenName,
            role: tokenRole,
            includeLiveKitToken: includeLiveKit,
          }),
        });
      } else {
        res = await fetch('/api/v1/rooms?limit=10', {
          method: 'GET',
          headers,
        });
      }

      setApiStatus(res.status);
      const data = await res.json();
      setApiResponse(JSON.stringify(data, null, 2));

      if (playgroundTab === 'create-room' && res.ok && data.room) {
        setCreatedRoomCode(data.room);
        setTokenRoom(data.room);
      }
    } catch (err) {
      setApiStatus(500);
      setApiResponse(
        JSON.stringify(
          { error: err instanceof Error ? err.message : 'Request failed' },
          null,
          2
        )
      );
    } finally {
      setRunning(false);
    }
  };

  const snippets: Record<LangTab, string> = {
    curl: `# 1. Create a JUMMP room
curl -X POST "https://jummp.live/api/v1/rooms" \\
  -H "Authorization: Bearer YOUR_DEVELOPER_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Q4 Townhall",
    "hostName": "Alex Rivera",
    "webinarMode": true
  }'

# 2. Issue an admitted participant + LiveKit SFU token
curl -X POST "https://jummp.live/api/v1/tokens" \\
  -H "Authorization: Bearer YOUR_DEVELOPER_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "room": "jmp-abc123def456",
    "name": "Sarah K.",
    "role": "admitted",
    "includeLiveKitToken": true
  }'`,
    typescript: `const baseUrl = process.env.JUMMP_BASE_URL ?? 'https://jummp.live';
const apiKey = process.env.JUMMP_DEVELOPER_API_KEY!;

// 1. Provision a new meeting or webinar room
const roomRes = await fetch(\`\${baseUrl}/api/v1/rooms\`, {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${apiKey}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    title: 'Q4 Townhall',
    hostName: 'Alex Rivera',
    webinarMode: true,
  }),
});
const { room, hostToken, joinUrl, embedUrl } = await roomRes.json();

// 2. Issue a signed participant admission token
const tokenRes = await fetch(\`\${baseUrl}/api/v1/tokens\`, {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${apiKey}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    room,
    name: 'Sarah K.',
    role: 'admitted',
    includeLiveKitToken: true,
  }),
});
const { token, livekit } = await tokenRes.json();`,
    python: `import os
import requests

BASE_URL = os.getenv("JUMMP_BASE_URL", "https://jummp.live")
HEADERS = {
    "Authorization": f"Bearer {os.environ['JUMMP_DEVELOPER_API_KEY']}",
    "Content-Type": "application/json",
}

# 1. Create a room
room_resp = requests.post(
    f"{BASE_URL}/api/v1/rooms",
    headers=HEADERS,
    json={"title": "Q4 Townhall", "hostName": "Alex Rivera", "webinarMode": True},
    timeout=10,
)
room_data = room_resp.json()

# 2. Issue a participant token
token_resp = requests.post(
    f"{BASE_URL}/api/v1/tokens",
    headers=HEADERS,
    json={
        "room": room_data["room"],
        "name": "Sarah K.",
        "role": "admitted",
        "includeLiveKitToken": True,
    },
    timeout=10,
)`,
    iframe: `<iframe
  src="https://jummp.live/meet/jmp-abc123def456?embed=1"
  width="100%"
  height="720"
  allow="camera; microphone; display-capture; fullscreen; autoplay"
  style="border: 0; border-radius: 16px;"
  allowfullscreen
></iframe>`,
  };

  const docCards = [
    {
      title: 'Authentication & Capability Tokens',
      description:
        'HMAC-SHA256 v1 capability tokens, host vs admitted scopes, and Developer API keys.',
      href: '/docs#authentication',
      icon: Key,
    },
    {
      title: 'REST API v1 Reference',
      description:
        'Complete request/response schemas for /api/v1/rooms, /api/v1/tokens, and /api/v1/health.',
      href: '/docs#rest-api',
      icon: Code2,
    },
    {
      title: 'LiveKit SFU & P2P Media Pipeline',
      description:
        'Server-side track grants, Webinar Mode enforcement, and automatic WebRTC P2P fallback.',
      href: '/docs#livekit-sfu',
      icon: Cpu,
    },
    {
      title: 'Webhooks & Supabase Realtime',
      description:
        'LiveKit webhook verification plus real-time knock, admission, chat, and presenter locks.',
      href: '/docs#webhooks',
      icon: Globe,
    },
    {
      title: 'Secure Iframe Embedding',
      description:
        'Embed JUMMP rooms inside LMS, SaaS portals, or internal tools with media permissions.',
      href: '/docs#embedding',
      icon: Shield,
    },
    {
      title: 'Error Codes & Rate Limits',
      description:
        'Standard HTTP status codes, heartbeat write throttling, and troubleshooting.',
      href: '/docs#errors',
      icon: Layers,
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#0a0a0a] flex flex-col">
      <Navbar />

      <main className="flex-1 pt-24 pb-20">
        {/* Hero Header */}
        <section className="border-b border-slate-200/80 bg-gradient-to-b from-blue-50/50 via-white to-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0b5cff] bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                  <Terminal className="w-3.5 h-3.5" />
                  JUMMP Developer Platform
                </span>
                <h1 className="text-3xl sm:text-5xl font-extrabold text-[#00053d] tracking-tight leading-tight">
                  Build live video & webinars into any app in minutes
                </h1>
                <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
                  Provision rooms programmatically, issue cryptographic capability &amp; LiveKit SFU tokens, and embed HD broadcasts with zero client downloads.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/docs"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0b5cff] hover:bg-[#0a75e7] text-white text-sm font-semibold shadow-sm shadow-blue-500/20 transition-all"
                  >
                    <BookOpen className="w-4 h-4" />
                    Read Full Documentation
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="/api/v1/openapi.json"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
                  >
                    <FileJson className="w-4 h-4 text-[#0b5cff]" />
                    OpenAPI 3.1 Spec
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                </div>
              </div>

              {/* Live Health Card */}
              <div className="w-full lg:w-96 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Live API Status
                  </span>
                  {health ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Operational v{health.version}
                    </span>
                  ) : healthError ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      <AlertCircle className="w-3.5 h-3.5" /> Unavailable
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Checking...</span>
                  )}
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Media Transport</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {health?.capabilities.mediaTransport ?? 'checking...'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Supabase Persistence</span>
                    <span className="font-semibold text-slate-800">
                      {health ? (health.capabilities.supabaseConfigured ? 'Connected' : 'Stateless') : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Token Signing</span>
                    <span className="font-semibold text-slate-800">
                      {health ? (health.capabilities.signingConfigured ? 'HMAC-SHA256 Ready' : 'Not Configured') : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">API Key Mode</span>
                    <span className="font-semibold text-slate-800">
                      {health ? (health.capabilities.developerKeyRequired ? 'Strict Key' : 'Sandbox Open') : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive API Playground */}
        <section id="playground" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0b5cff]">
                Interactive Sandbox
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#00053d] mt-1">
                API Explorer
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Test live JUMMP v1 endpoints directly against this deployment.
              </p>
            </div>
            {createdRoomCode && (
              <Link
                href={`/meet/${createdRoomCode}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Video className="w-4 h-4" />
                Join Created Room ({createdRoomCode})
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-6">
            {/* Left Controls */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'create-room', label: 'POST /v1/rooms' },
                  { id: 'issue-token', label: 'POST /v1/tokens' },
                  { id: 'list-rooms', label: 'GET /v1/rooms' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPlaygroundTab(tab.id as PlaygroundTab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                      playgroundTab === tab.id
                        ? 'bg-[#0b5cff] text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Developer API Key (optional in sandbox mode)
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Bearer token (if JUMMP_DEVELOPER_API_KEY is set)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0b5cff]"
                />
              </div>

              {playgroundTab === 'create-room' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Room Title
                    </label>
                    <input
                      type="text"
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0b5cff]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Host Name
                    </label>
                    <input
                      type="text"
                      value={hostName}
                      onChange={(e) => setHostName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0b5cff]"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={webinarMode}
                      onChange={(e) => setWebinarMode(e.target.checked)}
                      className="rounded border-slate-300 text-[#0b5cff] focus:ring-[#0b5cff]"
                    />
                    Enable Webinar Mode (attendees join view-only until approved)
                  </label>
                </div>
              )}

              {playgroundTab === 'issue-token' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Room Code
                    </label>
                    <input
                      type="text"
                      value={tokenRoom}
                      onChange={(e) => setTokenRoom(e.target.value)}
                      placeholder="jmp-xxxxxxxxxxxx"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0b5cff]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Participant Name
                    </label>
                    <input
                      type="text"
                      value={tokenName}
                      onChange={(e) => setTokenName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0b5cff]"
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="text-xs font-semibold text-slate-600">Role:</label>
                    {(['admitted', 'host'] as const).map((r) => (
                      <label key={r} className="flex items-center gap-1.5 text-xs text-slate-700">
                        <input
                          type="radio"
                          name="role"
                          checked={tokenRole === r}
                          onChange={() => setTokenRole(r)}
                        />
                        {r}
                      </label>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeLiveKit}
                      onChange={(e) => setIncludeLiveKit(e.target.checked)}
                    />
                    Include LiveKit SFU JWT (if configured)
                  </label>
                </div>
              )}

              {playgroundTab === 'list-rooms' && (
                <p className="text-xs text-slate-600 bg-white p-3 rounded-xl border border-slate-200">
                  Fetches up to 10 recent rooms from Supabase (<code className="font-mono">GET /api/v1/rooms?limit=10</code>).
                </p>
              )}

              <button
                type="button"
                onClick={runPlayground}
                disabled={running}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b5cff] hover:bg-[#0a75e7] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-all"
              >
                <Play className="w-4 h-4" />
                {running ? 'Sending Request...' : 'Send API Request'}
              </button>
            </div>

            {/* Right Response */}
            <div className="lg:col-span-7 flex flex-col rounded-2xl bg-slate-950 text-slate-100 p-4 font-mono text-xs overflow-hidden shadow-md">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Response</span>
                  {apiStatus !== null && (
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        apiStatus >= 200 && apiStatus < 300
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      HTTP {apiStatus}
                    </span>
                  )}
                </div>
                {apiResponse && (
                  <button
                    type="button"
                    onClick={() => copyText(apiResponse, 'playground-res')}
                    className="text-slate-400 hover:text-white inline-flex items-center gap-1"
                  >
                    {copiedId === 'playground-res' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === 'playground-res' ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
              <pre className="flex-1 overflow-x-auto text-emerald-300 leading-relaxed min-h-[240px]">
                {apiResponse || '// Click "Send API Request" to inspect the live JSON response'}
              </pre>
            </div>
          </div>
        </section>

        {/* Quickstart Code Examples */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0b5cff]">
              Quickstart
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#00053d] mt-1">
              Integrate in your stack
            </h2>
          </div>

          <div className="rounded-2xl bg-slate-950 text-slate-100 p-4 sm:p-6 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'curl', label: 'cURL' },
                  { id: 'typescript', label: 'TypeScript / Node' },
                  { id: 'python', label: 'Python' },
                  { id: 'iframe', label: 'Iframe Embed' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLangTab(t.id as LangTab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      langTab === t.id
                        ? 'bg-[#0b5cff] text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => copyText(snippets[langTab], 'quickstart')}
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5"
              >
                {copiedId === 'quickstart' ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedId === 'quickstart' ? 'Copied' : 'Copy snippet'}</span>
              </button>
            </div>
            <pre className="font-mono text-xs sm:text-sm text-blue-200 overflow-x-auto leading-relaxed">
              {snippets[langTab]}
            </pre>
          </div>
        </section>

        {/* Documentation Sections Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0b5cff]">
                Documentation Guides
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#00053d] mt-1">
                Explore the full platform docs
              </h2>
            </div>
            <Link
              href="/docs"
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#0b5cff] hover:underline"
            >
              View all docs <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {docCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className="group rounded-2xl border border-slate-200 hover:border-[#0b5cff]/50 bg-white p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0b5cff] group-hover:bg-[#0b5cff] group-hover:text-white flex items-center justify-center transition-colors mb-4">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#00053d] group-hover:text-[#0b5cff] transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#0b5cff]">
                    <span>Read guide</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Environment Variables Reference */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[#00053d] font-bold text-lg mb-3">
              <Zap className="w-5 h-5 text-[#0b5cff]" />
              Required &amp; Optional Environment Variables
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              {[
                { name: 'MEETING_TOKEN_SECRET', desc: 'Min 24-char secret for HMAC-SHA256 capability tokens' },
                { name: 'JUMMP_DEVELOPER_API_KEY', desc: 'Optional secret key to lock /api/v1/* endpoints' },
                { name: 'NEXT_PUBLIC_SUPABASE_URL', desc: 'Supabase project URL for room persistence & realtime' },
                { name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', desc: 'Supabase anon key for DB & broadcast channels' },
                { name: 'LIVEKIT_API_KEY / LIVEKIT_API_SECRET', desc: 'LiveKit SFU credentials (falls back to P2P if unset)' },
                { name: 'NEXT_PUBLIC_LIVEKIT_URL', desc: 'LiveKit WebSocket URL (wss://...)' },
              ].map((env) => (
                <div
                  key={env.name}
                  className="flex items-start gap-2.5 bg-white p-3 rounded-xl border border-slate-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">{env.name}</div>
                    <div className="font-sans text-slate-500 mt-0.5">{env.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <ViewportIndicator />
    </div>
  );
}
