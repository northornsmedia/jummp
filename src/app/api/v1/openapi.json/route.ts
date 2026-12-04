import { NextRequest, NextResponse } from 'next/server';
import { getPublicBaseUrl } from '@/lib/developerAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const baseUrl = getPublicBaseUrl(req);

  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'JUMMP Developer API',
      version: '1.0.0',
      description:
        'REST API for creating JUMMP Meet rooms, issuing cryptographic participant & LiveKit SFU tokens, managing webinar permissions, and consuming lifecycle webhooks.',
      contact: {
        name: 'JUMMP Developer Platform',
        url: `${baseUrl}/developers`,
      },
    },
    servers: [
      {
        url: baseUrl,
        description: 'Current JUMMP Deployment',
      },
    ],
    tags: [
      { name: 'System', description: 'Service health and API specification' },
      { name: 'Rooms', description: 'Create, list, inspect, and end JUMMP rooms' },
      { name: 'Tokens', description: 'Issue capability and LiveKit SFU media tokens' },
      { name: 'Meet Internal', description: 'Session lifecycle, host promotion, and heartbeats' },
      { name: 'LiveKit', description: 'SFU media token, track permissions, and webhook receiver' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Pass JUMMP_DEVELOPER_API_KEY as a Bearer token.',
        },
        ApiKeyHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description: 'Alternative header for JUMMP_DEVELOPER_API_KEY.',
        },
      },
    },
    paths: {
      '/api/v1/health': {
        get: {
          tags: ['System'],
          summary: 'Check API & media transport health',
          responses: {
            '200': { description: 'Service health and configured capabilities' },
          },
        },
      },
      '/api/v1/openapi.json': {
        get: {
          tags: ['System'],
          summary: 'Download OpenAPI 3.1.0 specification',
          responses: {
            '200': { description: 'OpenAPI JSON document' },
          },
        },
      },
      '/api/v1/rooms': {
        get: {
          tags: ['Rooms'],
          summary: 'List recent JUMMP rooms',
          security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
          parameters: [
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
            {
              name: 'status',
              in: 'query',
              schema: { type: 'string', enum: ['scheduled', 'active', 'ended', 'expired'] },
            },
          ],
          responses: {
            '200': { description: 'List of rooms' },
            '401': { description: 'Unauthorized' },
          },
        },
        post: {
          tags: ['Rooms'],
          summary: 'Create a new JUMMP meeting or webinar room',
          security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    slug: { type: 'string', example: 'wipa-5g-patent-race-2026' },
                    title: { type: 'string', example: 'Q4 Product Townhall' },
                    hostName: { type: 'string', example: 'Alex Rivera' },
                    webinarMode: { type: 'boolean', default: false },
                    scheduledAt: { type: 'string', format: 'date-time' },
                    durationMinutes: { type: 'number', example: 60 },
                    expiresAt: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
          responses: {
            '201': { description: 'Created room with hostToken, hostPassword, joinUrl, and embedUrl' },
            '400': { description: 'Invalid request body' },
            '401': { description: 'Unauthorized' },
            '503': { description: 'Signing secret not configured' },
          },
        },
      },
      '/api/v1/rooms/{roomId}': {
        get: {
          tags: ['Rooms'],
          summary: 'Get room status and metadata',
          security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
          parameters: [
            { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: {
            '200': { description: 'Room metadata and lifecycle state' },
            '404': { description: 'Room not found' },
          },
        },
        delete: {
          tags: ['Rooms'],
          summary: 'End a JUMMP room',
          security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
          parameters: [
            { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
          ],
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    hostToken: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Room ended' },
            '401': { description: 'Unauthorized' },
          },
        },
      },
      '/api/v1/rooms/{roomId}/verify-host': {
        post: {
          tags: ['Rooms'],
          summary: 'Verify hostPassword and issue hostToken + LiveKit host JWT',
          parameters: [
            { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['hostPassword'],
                  properties: {
                    room: { type: 'string' },
                    hostPassword: { type: 'string', example: 'WIPA-7K9M2P' },
                    name: { type: 'string', example: 'Tim Pohlmann' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Valid host credentials with hostToken and LiveKit JWT' },
            '401': { description: 'Invalid host password' },
            '410': { description: 'This room is no longer available (expired)' },
          },
        },
      },
      '/api/v1/tokens': {
        post: {
          tags: ['Tokens'],
          summary: 'Issue a participant capability token and optional LiveKit SFU JWT',
          security: [{ BearerAuth: [] }, { ApiKeyHeader: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['room', 'name'],
                  properties: {
                    room: { type: 'string', example: 'jmp-abc123def456' },
                    name: { type: 'string', example: 'Sarah K.' },
                    role: { type: 'string', enum: ['admitted', 'host'], default: 'admitted' },
                    participantId: { type: 'string' },
                    hostToken: { type: 'string' },
                    includeLiveKitToken: { type: 'boolean', default: false },
                    canPublish: { type: 'boolean', default: true },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Issued capability token and optional LiveKit JWT' },
            '400': { description: 'Missing room or name' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Forbidden' },
            '410': { description: 'This room is no longer available (expired)' },
          },
        },
      },
      '/api/meet/session': {
        post: {
          tags: ['Meet Internal'],
          summary: 'Create an anonymous room and hostToken',
          responses: { '200': { description: 'Room code and hostToken' } },
        },
        patch: {
          tags: ['Meet Internal'],
          summary: 'Verify a hostToken for a room',
          responses: { '200': { description: 'Validation result' } },
        },
        put: {
          tags: ['Meet Internal'],
          summary: 'Admit a guest and issue an admissionToken',
          responses: { '200': { description: 'Admission token' } },
        },
      },
      '/api/meet/heartbeat': {
        post: {
          tags: ['Meet Internal'],
          summary: 'Send participant heartbeat, keepalive, leave, or end signal',
          responses: { '200': { description: 'Updated participant count' } },
        },
      },
      '/api/meet/promote': {
        post: {
          tags: ['Meet Internal'],
          summary: 'Promote an admitted participant to co-host',
          responses: { '200': { description: 'New hostToken for promoted participant' } },
        },
      },
      '/api/meet/event': {
        post: {
          tags: ['Meet Internal'],
          summary: 'Sign a host broadcast event payload',
          responses: { '200': { description: 'HMAC signature and timestamp' } },
        },
        put: {
          tags: ['Meet Internal'],
          summary: 'Verify a signed host broadcast event',
          responses: { '200': { description: 'Verification result' } },
        },
      },
      '/api/livekit/token': {
        post: {
          tags: ['LiveKit'],
          summary: 'Exchange a JUMMP capability credential for a LiveKit SFU JWT (or P2P fallback)',
          responses: { '200': { description: 'LiveKit token + URL or P2P fallback' } },
        },
      },
      '/api/livekit/permission': {
        post: {
          tags: ['LiveKit'],
          summary: 'Update SFU publish grants (APPROVE_MEDIA, REVOKE_MEDIA, TOGGLE_WEBINAR_MODE, MUTE_ALL_ATTENDEES, STOP_ALL_ATTENDEES_VIDEO)',
          responses: { '200': { description: 'Permission update result' } },
        },
      },
      '/api/livekit/webhook': {
        post: {
          tags: ['LiveKit'],
          summary: 'Receive signed LiveKit SFU room and participant lifecycle webhooks',
          responses: { '200': { description: 'Webhook processed' } },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: {
      'Content-Disposition': 'inline; filename="jummp-openapi.json"',
    },
  });
}
