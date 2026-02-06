# Sentinel API Documentation

**Version**: 1.0  
**Base URL**: `https://api.sentinel.io`  
**Last Updated**: February 5, 2026

---

## Table of Contents

1. [Overview](#overview)
2. [Authentication](#authentication)
3. [Rate Limiting](#rate-limiting)
4. [Error Handling](#error-handling)
5. [Ingestion API](#ingestion-api)
6. [Dashboard API](#dashboard-api)
7. [Projects API](#projects-api)
8. [Releases API](#releases-api)
9. [Webhooks](#webhooks)
10. [SDK Reference](#sdk-reference)

---

## Overview

The Sentinel API provides programmatic access to error monitoring, analysis, and management capabilities. The API is organized into two main sections:

- **Ingestion API**: High-throughput endpoints for receiving error events from your applications
- **Dashboard API**: REST API for querying, managing, and analyzing errors

### API Endpoints

| Service   | Base URL                     | Purpose                     |
| --------- | ---------------------------- | --------------------------- |
| Ingestion | `https://ingest.sentinel.io` | Error event ingestion       |
| Dashboard | `https://api.sentinel.io`    | Data queries and management |

### Data Format

- All requests and responses use JSON
- Timestamps are Unix milliseconds (e.g., `1707148800000`)
- All endpoints use HTTPS only

---

## Authentication

### API Keys (Ingestion)

For sending error events from your application:

```http
POST https://ingest.sentinel.io/api/v1/events
X-Sentinel-Key: sk_live_abc123...
Content-Type: application/json
```

**API Key Types:**

- `sk_live_*` - Production keys
- `sk_test_*` - Test/development keys

**Finding Your API Key:**

1. Go to Project Settings
2. Navigate to "API Keys" tab
3. Copy your project's API key

**Security:**

- Never expose API keys in client-side code
- Rotate keys if compromised
- Use environment variables to store keys

### JWT Authentication (Dashboard API)

For dashboard and management operations:

```http
GET https://api.sentinel.io/api/v1/projects
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Obtaining a JWT:**

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "your-password"
}
```

**Response:**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": 1707235200000,
  "user": {
    "id": "usr_123",
    "email": "user@example.com",
    "name": "John Doe"
  }
}
```

**Token Expiry:**

- Tokens expire after 24 hours
- Refresh by re-authenticating
- Store securely (httpOnly cookies recommended)

---

## Rate Limiting

Rate limits vary by plan and endpoint type.

### Limits by Plan

| Plan | Ingestion  | Dashboard API |
| ---- | ---------- | ------------- |
| Free | 1,000/min  | 100/min       |
| Pro  | 10,000/min | 500/min       |

### Rate Limit Headers

Every response includes rate limit information:

```http
HTTP/1.1 200 OK
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 847
X-RateLimit-Reset: 1707148860000
```

### Rate Limit Exceeded

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json

{
  "error": {
    "code": "rate_limit_exceeded",
    "message": "Rate limit exceeded. Try again in 42 seconds.",
    "retryAfter": 42
  }
}
```

**Best Practices:**

- Implement exponential backoff
- Batch events when possible
- Monitor `X-RateLimit-Remaining` header
- Cache dashboard queries

---

## Error Handling

### Standard Error Response

```json
{
  "error": {
    "code": "invalid_request",
    "message": "The 'events' field is required",
    "field": "events",
    "requestId": "req_abc123"
  }
}
```

### Error Codes

| Code                    | HTTP Status | Description                      |
| ----------------------- | ----------- | -------------------------------- |
| `invalid_request`       | 400         | Malformed request body           |
| `authentication_failed` | 401         | Invalid or missing API key/token |
| `forbidden`             | 403         | Insufficient permissions         |
| `not_found`             | 404         | Resource not found               |
| `rate_limit_exceeded`   | 429         | Too many requests                |
| `internal_error`        | 500         | Server error                     |
| `service_unavailable`   | 503         | Temporary service outage         |

### Request IDs

Every response includes a unique `X-Request-ID` header:

```http
X-Request-ID: req_abc123def456
```

Include this when contacting support for faster troubleshooting.

---

## Ingestion API

### POST /api/v1/events

Ingest error events from your application.

**Endpoint:**

```
POST https://ingest.sentinel.io/api/v1/events
```

**Headers:**

```http
X-Sentinel-Key: sk_live_your_api_key
Content-Type: application/json
```

**Request Body:**

```json
{
  "events": [
    {
      "timestamp": 1707148800000,
      "message": "Cannot read property 'id' of undefined",
      "stack": "TypeError: Cannot read property 'id' of undefined\n    at getUserProfile (/app/users.js:45:12)\n    at processRequest (/app/api.js:120:5)",
      "type": "TypeError",
      "environment": "production",
      "release": "v1.2.3",
      "context": {
        "user": {
          "id": "user_123"
        },
        "request": {
          "url": "/api/users/profile",
          "method": "GET",
          "headers": {
            "user-agent": "Mozilla/5.0..."
          }
        },
        "tags": {
          "team": "backend",
          "feature": "user-profile"
        }
      }
    }
  ]
}
```

**Field Descriptions:**

| Field                    | Type   | Required | Description                                      |
| ------------------------ | ------ | -------- | ------------------------------------------------ |
| `events`                 | Array  | ✓        | Array of error events (max 100 per request)      |
| `timestamp`              | Number | ✓        | Unix timestamp in milliseconds                   |
| `message`                | String | ✓        | Error message (max 500 chars)                    |
| `stack`                  | String | ✓        | Stack trace (max 10,000 chars)                   |
| `type`                   | String | ✓        | Error type (e.g., "TypeError", "Error")          |
| `environment`            | String |          | Environment name (e.g., "production", "staging") |
| `release`                | String |          | Release version (e.g., "v1.2.3", git SHA)        |
| `context`                | Object |          | Additional context data                          |
| `context.user`           | Object |          | User information (no PII)                        |
| `context.user.id`        | String |          | User identifier                                  |
| `context.request`        | Object |          | Request details                                  |
| `context.request.url`    | String |          | Request URL                                      |
| `context.request.method` | String |          | HTTP method                                      |
| `context.tags`           | Object |          | Custom tags (max 20 key-value pairs)             |

**Response:**

```json
{
  "accepted": 1,
  "eventIds": ["evt_abc123def456"],
  "receivedAt": 1707148801234
}
```

**Response Fields:**

| Field        | Type   | Description                                |
| ------------ | ------ | ------------------------------------------ |
| `accepted`   | Number | Number of events successfully accepted     |
| `eventIds`   | Array  | Unique IDs for each accepted event         |
| `receivedAt` | Number | Server timestamp when events were received |

**Example (cURL):**

```bash
curl -X POST https://ingest.sentinel.io/api/v1/events \
  -H "X-Sentinel-Key: sk_live_abc123" \
  -H "Content-Type: application/json" \
  -d '{
    "events": [{
      "timestamp": 1707148800000,
      "message": "Database connection failed",
      "stack": "Error: Database connection failed\n    at connect (db.js:10)",
      "type": "Error",
      "environment": "production"
    }]
  }'
```

**Error Responses:**

```json
// 400 Bad Request - Invalid payload
{
  "error": {
    "code": "invalid_request",
    "message": "Events array cannot be empty",
    "field": "events"
  }
}

// 401 Unauthorized - Invalid API key
{
  "error": {
    "code": "authentication_failed",
    "message": "Invalid API key"
  }
}

// 413 Payload Too Large - Too many events
{
  "error": {
    "code": "payload_too_large",
    "message": "Maximum 100 events per request",
    "limit": 100
  }
}
```

**Best Practices:**

1. **Batch events**: Send multiple events in one request (up to 100)
2. **Handle failures**: Implement retry logic with exponential backoff
3. **Sanitize data**: Remove sensitive information before sending
4. **Set release**: Always include release/version for better tracking
5. **Use environment**: Clearly separate prod/staging/dev errors

**Example with Retry:**

```javascript
async function sendEvents(events, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch('https://ingest.sentinel.io/api/v1/events', {
        method: 'POST',
        headers: {
          'X-Sentinel-Key': process.env.SENTINEL_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ events })
      })

      if (response.ok) {
        return await response.json()
      }

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After') || Math.pow(2, i)
        await sleep(retryAfter * 1000)
        continue
      }

      throw new Error(`HTTP ${response.status}`)
    } catch (error) {
      if (i === retries - 1) throw error
      await sleep(Math.pow(2, i) * 1000)
    }
  }
}
```

---

## Dashboard API

### Authentication

All dashboard API endpoints require JWT authentication:

```http
Authorization: Bearer <your-jwt-token>
```

---

### GET /api/v1/projects

List all projects accessible to the authenticated user.

**Endpoint:**

```
GET https://api.sentinel.io/api/v1/projects
```

**Headers:**

```http
Authorization: Bearer eyJhbGc...
```

**Query Parameters:**

| Parameter | Type   | Default | Description                 |
| --------- | ------ | ------- | --------------------------- |
| `limit`   | Number | 50      | Number of results (max 100) |
| `offset`  | Number | 0       | Pagination offset           |

**Response:**

```json
{
  "projects": [
    {
      "id": "proj_abc123",
      "name": "My Web App",
      "slug": "my-web-app",
      "plan": "pro",
      "createdAt": 1707148800000,
      "environments": ["production", "staging"],
      "stats": {
        "totalErrors": 1247,
        "unresolvedErrors": 23,
        "affectedUsers": 189
      }
    }
  ],
  "pagination": {
    "total": 1,
    "limit": 50,
    "offset": 0,
    "hasMore": false
  }
}
```

**Example:**

```bash
curl https://api.sentinel.io/api/v1/projects \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### POST /api/v1/projects

Create a new project.

**Endpoint:**

```
POST https://api.sentinel.io/api/v1/projects
```

**Request Body:**

```json
{
  "name": "My New Project",
  "slug": "my-new-project"
}
```

**Response:**

```json
{
  "project": {
    "id": "proj_xyz789",
    "name": "My New Project",
    "slug": "my-new-project",
    "apiKey": "sk_live_newkey123...",
    "createdAt": 1707148800000
  }
}
```

---

### GET /api/v1/projects/:projectId/errors

List error groups for a project.

**Endpoint:**

```
GET https://api.sentinel.io/api/v1/projects/:projectId/errors
```

**Query Parameters:**

| Parameter     | Type   | Default   | Description                                                                                    |
| ------------- | ------ | --------- | ---------------------------------------------------------------------------------------------- |
| `status`      | String | all       | Filter by status: `unresolved`, `resolved`, `ignored`, `all`                                   |
| `environment` | String |           | Filter by environment                                                                          |
| `sort`        | String | -lastSeen | Sort field: `lastSeen`, `count`, `firstSeen`, `affectedUsers` (prefix with `-` for descending) |
| `limit`       | Number | 50        | Number of results (max 100)                                                                    |
| `offset`      | Number | 0         | Pagination offset                                                                              |
| `search`      | String |           | Search in error messages                                                                       |

**Response:**

```json
{
  "errors": [
    {
      "id": "err_abc123",
      "fingerprint": "a1b2c3d4",
      "type": "TypeError",
      "message": "Cannot read property 'id' of undefined",
      "status": "unresolved",
      "count": 47,
      "affectedUsers": 12,
      "firstSeen": 1707148800000,
      "lastSeen": 1707235200000,
      "environments": ["production"],
      "releases": ["v1.2.3", "v1.2.4"],
      "rca": {
        "suspectedFile": "/app/users.js",
        "suspectedFunction": "getUserProfile",
        "confidence": 0.85
      }
    }
  ],
  "pagination": {
    "total": 156,
    "limit": 50,
    "offset": 0,
    "hasMore": true
  }
}
```

**Example:**

```bash
# Get unresolved production errors
curl "https://api.sentinel.io/api/v1/projects/proj_abc123/errors?status=unresolved&environment=production" \
  -H "Authorization: Bearer eyJhbGc..."

# Search for specific errors
curl "https://api.sentinel.io/api/v1/projects/proj_abc123/errors?search=database" \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### GET /api/v1/errors/:errorId

Get detailed information about a specific error group.

**Endpoint:**

```
GET https://api.sentinel.io/api/v1/errors/:errorId
```

**Response:**

```json
{
  "error": {
    "id": "err_abc123",
    "projectId": "proj_abc123",
    "fingerprint": "a1b2c3d4",
    "type": "TypeError",
    "message": "Cannot read property 'id' of undefined",
    "status": "unresolved",
    "count": 47,
    "affectedUsers": 12,
    "firstSeen": 1707148800000,
    "lastSeen": 1707235200000,
    "environments": ["production"],
    "releases": ["v1.2.3", "v1.2.4"],
    "assignedTo": {
      "id": "usr_xyz789",
      "name": "Jane Doe",
      "email": "jane@example.com"
    },
    "tags": ["backend", "critical"],
    "rca": {
      "suspectedFile": "/app/users.js",
      "suspectedFunction": "getUserProfile",
      "explanation": "This error occurs in /app/users.js within the getUserProfile function. It appeared shortly after release v1.2.4 was deployed. The error suggests a null or undefined value is being accessed.",
      "confidence": 0.85,
      "relatedRelease": {
        "id": "rel_123",
        "version": "v1.2.4",
        "deployedAt": 1707148700000
      },
      "analyzedAt": 1707148900000
    }
  },
  "events": [
    {
      "id": "evt_001",
      "timestamp": 1707235200000,
      "environment": "production",
      "release": "v1.2.4",
      "context": {
        "user": {
          "id": "user_123"
        },
        "request": {
          "url": "/api/users/profile",
          "method": "GET"
        }
      },
      "stack": "TypeError: Cannot read property 'id' of undefined\n    at getUserProfile (/app/users.js:45:12)"
    }
  ],
  "timeline": [
    {
      "timestamp": 1707148800000,
      "type": "first_seen",
      "description": "Error first detected"
    },
    {
      "timestamp": 1707148900000,
      "type": "rca_completed",
      "description": "Root cause analysis completed"
    }
  ]
}
```

**Example:**

```bash
curl https://api.sentinel.io/api/v1/errors/err_abc123 \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### PATCH /api/v1/errors/:errorId

Update an error group's status or metadata.

**Endpoint:**

```
PATCH https://api.sentinel.io/api/v1/errors/:errorId
```

**Request Body:**

```json
{
  "status": "resolved",
  "assignedTo": "usr_xyz789",
  "tags": ["backend", "fixed-in-v1.2.5"]
}
```

**Updatable Fields:**

| Field        | Type   | Description                         |
| ------------ | ------ | ----------------------------------- |
| `status`     | String | `unresolved`, `resolved`, `ignored` |
| `assignedTo` | String | User ID to assign                   |
| `tags`       | Array  | Custom tags                         |

**Response:**

```json
{
  "error": {
    "id": "err_abc123",
    "status": "resolved",
    "assignedTo": {
      "id": "usr_xyz789",
      "name": "Jane Doe"
    },
    "tags": ["backend", "fixed-in-v1.2.5"],
    "updatedAt": 1707235300000
  }
}
```

**Example:**

```bash
# Mark error as resolved
curl -X PATCH https://api.sentinel.io/api/v1/errors/err_abc123 \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{"status": "resolved"}'

# Assign to team member
curl -X PATCH https://api.sentinel.io/api/v1/errors/err_abc123 \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{"assignedTo": "usr_xyz789"}'
```

---

### GET /api/v1/errors/:errorId/events

Get individual error events for an error group.

**Endpoint:**

```
GET https://api.sentinel.io/api/v1/errors/:errorId/events
```

**Query Parameters:**

| Parameter     | Type   | Default | Description                |
| ------------- | ------ | ------- | -------------------------- |
| `limit`       | Number | 20      | Number of events (max 100) |
| `offset`      | Number | 0       | Pagination offset          |
| `environment` | String |         | Filter by environment      |
| `release`     | String |         | Filter by release          |
| `from`        | Number |         | Start timestamp (Unix ms)  |
| `to`          | Number |         | End timestamp (Unix ms)    |

**Response:**

```json
{
  "events": [
    {
      "id": "evt_001",
      "timestamp": 1707235200000,
      "environment": "production",
      "release": "v1.2.4",
      "stack": "TypeError: Cannot read property 'id' of undefined\n    at getUserProfile (/app/users.js:45:12)",
      "context": {
        "user": {
          "id": "user_123"
        },
        "request": {
          "url": "/api/users/profile",
          "method": "GET"
        }
      }
    }
  ],
  "pagination": {
    "total": 47,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  }
}
```

**Example:**

```bash
# Get recent events
curl "https://api.sentinel.io/api/v1/errors/err_abc123/events?limit=10" \
  -H "Authorization: Bearer eyJhbGc..."

# Get events from specific time range
curl "https://api.sentinel.io/api/v1/errors/err_abc123/events?from=1707148800000&to=1707235200000" \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### GET /api/v1/projects/:projectId/stats

Get project-wide statistics.

**Endpoint:**

```
GET https://api.sentinel.io/api/v1/projects/:projectId/stats
```

**Query Parameters:**

| Parameter     | Type   | Default | Description                           |
| ------------- | ------ | ------- | ------------------------------------- |
| `period`      | String | 24h     | Time period: `1h`, `24h`, `7d`, `30d` |
| `environment` | String |         | Filter by environment                 |

**Response:**

```json
{
  "stats": {
    "totalErrors": 1247,
    "totalEvents": 5834,
    "uniqueErrors": 156,
    "affectedUsers": 892,
    "errorRate": 0.023
  },
  "breakdown": {
    "byEnvironment": {
      "production": 4521,
      "staging": 1313
    },
    "byType": {
      "TypeError": 2341,
      "Error": 1892,
      "ReferenceError": 601
    },
    "byStatus": {
      "unresolved": 23,
      "resolved": 120,
      "ignored": 13
    }
  },
  "timeseries": [
    {
      "timestamp": 1707148800000,
      "errorCount": 234,
      "eventCount": 567
    },
    {
      "timestamp": 1707152400000,
      "errorCount": 189,
      "eventCount": 445
    }
  ]
}
```

**Example:**

```bash
# Get last 7 days stats
curl "https://api.sentinel.io/api/v1/projects/proj_abc123/stats?period=7d" \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### POST /api/v1/errors/:errorId/merge

Merge multiple error groups into one.

**Endpoint:**

```
POST https://api.sentinel.io/api/v1/errors/:errorId/merge
```

**Request Body:**

```json
{
  "errorIds": ["err_xyz789", "err_def456"]
}
```

**Response:**

```json
{
  "merged": {
    "id": "err_abc123",
    "count": 142,
    "mergedFrom": ["err_xyz789", "err_def456"]
  }
}
```

**Use Case:**
When the automatic grouping creates separate groups for what should be the same error.

---

## Projects API

### GET /api/v1/projects/:projectId

Get project details.

**Response:**

```json
{
  "project": {
    "id": "proj_abc123",
    "name": "My Web App",
    "slug": "my-web-app",
    "plan": "pro",
    "createdAt": 1707148800000,
    "settings": {
      "alertSettings": {
        "newError": {
          "enabled": true,
          "channels": ["email"]
        },
        "spike": {
          "enabled": true,
          "threshold": 5.0,
          "channels": ["email"]
        },
        "regression": {
          "enabled": true,
          "channels": ["email"]
        }
      },
      "retentionDays": 30,
      "environments": ["production", "staging", "development"]
    },
    "team": [
      {
        "id": "usr_123",
        "name": "John Doe",
        "email": "john@example.com",
        "role": "owner"
      }
    ]
  }
}
```

---

### PATCH /api/v1/projects/:projectId

Update project settings.

**Request Body:**

```json
{
  "settings": {
    "alertSettings": {
      "spike": {
        "enabled": true,
        "threshold": 10.0
      }
    }
  }
}
```

**Response:**

```json
{
  "project": {
    "id": "proj_abc123",
    "settings": {
      "alertSettings": {
        "spike": {
          "enabled": true,
          "threshold": 10.0
        }
      }
    },
    "updatedAt": 1707235400000
  }
}
```

---

### POST /api/v1/projects/:projectId/api-keys

Generate a new API key.

**Request Body:**

```json
{
  "name": "Production Key",
  "environment": "production"
}
```

**Response:**

```json
{
  "apiKey": {
    "id": "key_abc123",
    "key": "sk_live_newkey456...",
    "name": "Production Key",
    "environment": "production",
    "createdAt": 1707235500000
  }
}
```

**⚠️ Important:** The full API key is only shown once. Store it securely.

---

### DELETE /api/v1/projects/:projectId/api-keys/:keyId

Revoke an API key.

**Response:**

```json
{
  "success": true,
  "revokedAt": 1707235600000
}
```

---

## Releases API

### POST /api/v1/projects/:projectId/releases

Create a release/deployment record.

**Endpoint:**

```
POST https://api.sentinel.io/api/v1/projects/:projectId/releases
```

**Request Body:**

```json
{
  "version": "v1.2.5",
  "environment": "production",
  "commits": ["a1b2c3d", "e4f5g6h"],
  "deployer": "deploy-bot"
}
```

**Response:**

```json
{
  "release": {
    "id": "rel_abc123",
    "projectId": "proj_abc123",
    "version": "v1.2.5",
    "environment": "production",
    "deployedAt": 1707235700000,
    "commits": ["a1b2c3d", "e4f5g6h"],
    "deployer": "deploy-bot"
  }
}
```

**Use Case:**
Track deployments to correlate errors with specific releases.

**Example:**

```bash
# Create release during deployment
curl -X POST https://api.sentinel.io/api/v1/projects/proj_abc123/releases \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{
    "version": "v1.2.5",
    "environment": "production",
    "commits": ["a1b2c3d"]
  }'
```

---

### GET /api/v1/projects/:projectId/releases

List releases.

**Query Parameters:**

| Parameter     | Type   | Default | Description           |
| ------------- | ------ | ------- | --------------------- |
| `environment` | String |         | Filter by environment |
| `limit`       | Number | 20      | Number of results     |

**Response:**

```json
{
  "releases": [
    {
      "id": "rel_abc123",
      "version": "v1.2.5",
      "environment": "production",
      "deployedAt": 1707235700000,
      "errorCount": 12,
      "healthScore": 0.92
    }
  ]
}
```

---

### GET /api/v1/releases/:releaseId/errors

Get errors introduced in a specific release.

**Response:**

```json
{
  "release": {
    "id": "rel_abc123",
    "version": "v1.2.5"
  },
  "newErrors": [
    {
      "id": "err_xyz789",
      "message": "Database timeout",
      "count": 45,
      "firstSeen": 1707235750000
    }
  ],
  "regressedErrors": [
    {
      "id": "err_def456",
      "message": "Auth failed",
      "resolvedAt": 1707148800000,
      "reappearedAt": 1707235800000
    }
  ]
}
```

---

## Webhooks

Receive real-time notifications when events occur.

### Webhook Events

| Event              | Description                          |
| ------------------ | ------------------------------------ |
| `error.new`        | New error group created              |
| `error.spike`      | Error occurrence spike detected      |
| `error.regression` | Previously resolved error reappeared |
| `error.resolved`   | Error marked as resolved             |

### Setting Up Webhooks

1. Go to Project Settings → Webhooks
2. Add webhook URL
3. Select events to subscribe to
4. Save

### Webhook Payload

```json
{
  "event": "error.new",
  "timestamp": 1707235900000,
  "data": {
    "error": {
      "id": "err_abc123",
      "projectId": "proj_abc123",
      "type": "TypeError",
      "message": "Cannot read property 'id' of undefined",
      "count": 1,
      "environment": "production",
      "url": "https://app.sentinel.io/projects/proj_abc123/errors/err_abc123"
    }
  }
}
```

### Webhook Security

Each webhook includes a signature header for verification:

```http
X-Sentinel-Signature: sha256=abc123def456...
```

**Verification (Node.js):**

```javascript
const crypto = require('crypto')

function verifyWebhook(payload, signature, secret) {
  const hash = crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex')

  return `sha256=${hash}` === signature
}

// In your webhook handler
app.post('/webhooks/sentinel', (req, res) => {
  const signature = req.headers['x-sentinel-signature']
  const secret = process.env.SENTINEL_WEBHOOK_SECRET

  if (!verifyWebhook(req.body, signature, secret)) {
    return res.status(401).send('Invalid signature')
  }

  // Process webhook
  const { event, data } = req.body

  if (event === 'error.new') {
    // Handle new error
    console.log('New error:', data.error.message)
  }

  res.status(200).send('OK')
})
```

---

## SDK Reference

### Node.js SDK

**Installation:**

```bash
npm install @sentinel/node
```

**Basic Setup:**

```javascript
const Sentinel = require('@sentinel/node')

const sentinel = new Sentinel({
  apiKey: process.env.SENTINEL_API_KEY,
  projectId: 'proj_abc123',
  environment: process.env.NODE_ENV,
  release: process.env.RELEASE_VERSION
})

// Initialize
sentinel.init()

// Manual error capture
try {
  riskyOperation()
} catch (error) {
  sentinel.captureError(error, {
    tags: { component: 'payment-processor' }
  })
}
```

**Express Middleware:**

```javascript
const express = require('express')
const app = express()

// Attach Sentinel middleware
app.use(sentinel.expressMiddleware())

// Your routes
app.get('/api/users', async (req, res) => {
  // Errors automatically captured
  const users = await db.users.find()
  res.json(users)
})

// Error handler (must be last)
app.use(sentinel.errorHandler())
```

**Context Enrichment:**

```javascript
// Set user context
sentinel.setUser({
  id: 'user_123'
  // Don't include email or name (PII)
})

// Set global tags
sentinel.setTags({
  region: 'us-east-1',
  serverVersion: '2.3.4'
})

// Set context for single error
sentinel.captureError(error, {
  context: {
    transactionId: 'txn_123',
    amount: 99.99
  }
})
```

---

### React SDK

**Installation:**

```bash
npm install @sentinel/react
```

**Basic Setup:**

```jsx
import { SentinelErrorBoundary, SentinelProvider } from '@sentinel/react'

function App() {
  return (
    <SentinelProvider
      apiKey={process.env.REACT_APP_SENTINEL_KEY}
      projectId="proj_abc123"
      environment={process.env.NODE_ENV}
    >
      <SentinelErrorBoundary
        fallback={<ErrorFallback />}
        onError={(error, errorInfo) => {
          console.log('Error captured:', error)
        }}
      >
        <YourApp />
      </SentinelErrorBoundary>
    </SentinelProvider>
  )
}
```

**Manual Error Capture:**

```jsx
import { useSentinel } from '@sentinel/react'

function MyComponent() {
  const sentinel = useSentinel()

  const handleClick = async () => {
    try {
      await fetchData()
    } catch (error) {
      sentinel.captureError(error, {
        tags: { component: 'data-fetcher' }
      })
    }
  }

  return <button onClick={handleClick}>Fetch Data</button>
}
```

**Custom Error Boundary:**

```jsx
import { withSentinel } from '@sentinel/react'

class CustomErrorBoundary extends React.Component {
  componentDidCatch(error, errorInfo) {
    this.props.sentinel.captureError(error, {
      context: { componentStack: errorInfo.componentStack }
    })
  }

  render() {
    return this.props.children
  }
}

export default withSentinel(CustomErrorBoundary)
```

---

## Best Practices

### 1. Error Grouping

Help Sentinel group errors accurately:

```javascript
// ✅ Good: Let SDK capture naturally
try {
  await fetchUser(userId)
} catch (error) {
  sentinel.captureError(error)
  throw error // Re-throw if needed
}

// ❌ Bad: Generic error messages
sentinel.captureError(new Error('Something went wrong'))

// ✅ Good: Specific error messages
sentinel.captureError(new Error(`Failed to fetch user ${userId}: ${error.message}`))
```

### 2. Context Usage

```javascript
// ✅ Good: Add helpful context
sentinel.captureError(error, {
  tags: {
    feature: 'checkout',
    paymentMethod: 'stripe'
  },
  context: {
    orderId: 'ord_123',
    amount: 99.99,
    currency: 'USD'
  }
})

// ❌ Bad: Include PII
sentinel.captureError(error, {
  context: {
    email: 'user@example.com', // Don't do this
    creditCard: '4242...' // Never do this
  }
})
```

### 3. Environment Separation

```javascript
// ✅ Always set environment
const sentinel = new Sentinel({
  environment: process.env.NODE_ENV // 'production', 'staging', 'development'
  // ...
})

// Use filters in dashboard to focus on production errors
```

### 4. Release Tracking

```javascript
// ✅ Track releases
const sentinel = new Sentinel({
  release: process.env.GIT_SHA || process.env.VERSION
  // ...
})

// Notify Sentinel of deployments
await fetch('https://api.sentinel.io/api/v1/projects/proj_123/releases', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    version: process.env.GIT_SHA,
    environment: 'production'
  })
})
```

### 5. Performance

```javascript
// ✅ Batch errors automatically (SDK does this)
// SDK buffers up to 10 events or 5 seconds

// ✅ Handle rate limits gracefully
// SDK has built-in retry with exponential backoff

// ✅ Don't block user requests
// Errors are sent asynchronously
```

---

## Code Examples

### Complete Node.js Setup

```javascript
// app.js
const express = require('express')
const Sentinel = require('@sentinel/node')

const app = express()

// Initialize Sentinel
const sentinel = new Sentinel({
  apiKey: process.env.SENTINEL_API_KEY,
  projectId: process.env.SENTINEL_PROJECT_ID,
  environment: process.env.NODE_ENV,
  release: process.env.GIT_SHA,
  beforeSend: (event) => {
    // Sanitize sensitive data
    if (event.context?.request?.body?.password) {
      event.context.request.body.password = '[REDACTED]'
    }
    return event
  }
})

sentinel.init()

// Request tracking middleware
app.use(sentinel.expressMiddleware())

// Your middleware
app.use(express.json())

// Routes
app.get('/api/users/:id', async (req, res) => {
  try {
    const user = await db.users.findById(req.params.id)

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    res.json(user)
  } catch (error) {
    // Error automatically captured by middleware
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Error handler (must be last)
app.use(sentinel.errorHandler())

// Start server
const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
```

### Complete React Setup

```jsx
// index.js
import React from 'react'
import ReactDOM from 'react-dom/client'
import { SentinelProvider, SentinelErrorBoundary } from '@sentinel/react'
import App from './App'

const root = ReactDOM.createRoot(document.getElementById('root'))

root.render(
  <React.StrictMode>
    <SentinelProvider
      apiKey={process.env.REACT_APP_SENTINEL_KEY}
      projectId={process.env.REACT_APP_SENTINEL_PROJECT_ID}
      environment={process.env.NODE_ENV}
      release={process.env.REACT_APP_GIT_SHA}
      beforeSend={(event) => {
        // Filter out errors from browser extensions
        if (event.stack?.includes('chrome-extension://')) {
          return null
        }
        return event
      }}
    >
      <SentinelErrorBoundary
        fallback={({ error, reset }) => (
          <div>
            <h2>Something went wrong</h2>
            <button onClick={reset}>Try again</button>
          </div>
        )}
      >
        <App />
      </SentinelErrorBoundary>
    </SentinelProvider>
  </React.StrictMode>
)

// App.js
import { useSentinel } from '@sentinel/react'

function App() {
  const sentinel = useSentinel()

  React.useEffect(() => {
    // Set user context after login
    const user = getCurrentUser()
    if (user) {
      sentinel.setUser({ id: user.id })
    }
  }, [sentinel])

  return <div className="App">{/* Your app */}</div>
}
```

---

## API Changelog

### v1.0 (Current)

**Released**: February 5, 2026

- Initial public release
- Error ingestion API
- Dashboard REST API
- Project management
- Release tracking
- Webhooks

### Upcoming

**v1.1** (Planned: March 2026)

- Source map upload API
- Performance monitoring endpoints
- Advanced filtering

---

## Support

### Getting Help

- **Documentation**: https://docs.sentinel.io
- **Support Email**: support@sentinel.io
- **Status Page**: https://status.sentinel.io

### Report Issues

When reporting API issues, include:

- Request ID (from `X-Request-ID` header)
- Timestamp
- Endpoint and method
- Request/response bodies (sanitized)

---

**End of API Documentation**
