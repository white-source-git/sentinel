# System Design Document (SDD)

## Product Name

**Sentinel** - Error Monitoring & Root Cause Analysis Platform

---

## 1. Overview

### 1.1 Purpose

This document describes the technical architecture, data models, APIs, and infrastructure design for Sentinel - a developer-first error monitoring platform that captures, groups, and analyzes application errors with intelligent root cause analysis.

### 1.2 Scope

This design covers the MVP implementation including:

- Error ingestion pipeline
- Real-time processing and grouping
- Web dashboard
- Alerting system
- Authentication and authorization
- Initial RCA capabilities

### 1.3 Design Goals

- **High Availability**: 99.9% uptime for ingestion endpoints
- **Low Latency**: < 1 minute from error occurrence to dashboard visibility
- **Scalability**: Handle 100K+ events/hour with horizontal scaling
- **Cost Efficiency**: Optimized for startup budgets
- **Simplicity**: Easy to deploy, operate, and debug

---

## 2. System Architecture

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Applications                       │
│                   (Node.js, React with SDK)                     │
└────────────────────────┬────────────────────────────────────────┘
                         │ HTTPS
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                         API Gateway                              │
│                    (Rate Limiting, Auth)                         │
└────────────────────────┬────────────────────────────────────────┘
                         │
          ┌──────────────┴──────────────┐
          ▼                             ▼
┌──────────────────┐          ┌──────────────────┐
│  Ingestion API   │          │   Dashboard API  │
│   (Express.js)   │          │   (Express.js)   │
└────────┬─────────┘          └────────┬─────────┘
         │                              │
         │ Publish                      │ Read
         ▼                              ▼
┌──────────────────┐          ┌──────────────────┐
│   Redis Queue    │          │    MongoDB       │
│    (BullMQ)      │          │   (Primary DB)   │
└────────┬─────────┘          └──────────────────┘
         │
         │ Consume
         ▼
┌──────────────────────────────────────┐
│      Background Workers              │
│  ┌────────────┐  ┌────────────┐     │
│  │  Grouping  │  │    RCA     │     │
│  │  Worker    │  │  Worker    │     │
│  └─────┬──────┘  └──────┬─────┘     │
└────────┼─────────────────┼───────────┘
         │                 │
         │ Write           │ Write
         ▼                 ▼
┌──────────────────────────────────────┐
│           MongoDB                     │
│  (ErrorEvents, ErrorGroups, etc.)    │
└──────────────────────────────────────┘
         │
         │ Triggers
         ▼
┌──────────────────┐
│  Alert Worker    │
│  (Email/Webhook) │
└──────────────────┘
```

### 2.2 Component Overview

| Component          | Technology         | Purpose                            | Scaling Strategy       |
| ------------------ | ------------------ | ---------------------------------- | ---------------------- |
| SDK                | TypeScript         | Capture & send errors              | N/A (client-side)      |
| API Gateway        | Nginx/Caddy        | Routing, SSL, rate limiting        | Vertical scaling       |
| Ingestion API      | Node.js + Express  | Receive error payloads             | Horizontal (stateless) |
| Dashboard API      | Node.js + Express  | Serve web app, queries             | Horizontal (stateless) |
| Message Queue      | Redis + BullMQ     | Decouple ingestion from processing | Vertical + clustering  |
| Background Workers | Node.js            | Process, group, analyze errors     | Horizontal (workers)   |
| Database           | MongoDB            | Store all data                     | Replica set, sharding  |
| Web App            | React + TypeScript | User interface                     | CDN + static hosting   |
| Alert Service      | Node.js            | Send notifications                 | Horizontal (workers)   |

---

## 3. Detailed Component Design

### 3.1 SDK (Client Library)

#### 3.1.1 Responsibilities

- Capture uncaught exceptions and promise rejections
- Extract stack traces and context
- Batch and send errors to ingestion API
- Handle network failures gracefully

#### 3.1.2 SDK Architecture

```javascript
class SentinelClient {
  constructor(config) {
    this.apiKey = config.apiKey
    this.projectId = config.projectId
    this.environment = config.environment
    this.endpoint = config.endpoint || 'https://ingest.sentinel.io'
    this.buffer = []
    this.flushInterval = 5000 // 5 seconds
  }

  init() {
    // Hook into error handlers
    this.setupErrorHandlers()
    this.startFlushTimer()
  }

  captureError(error, context = {}) {
    const payload = {
      timestamp: Date.now(),
      message: error.message,
      stack: error.stack,
      type: error.name,
      environment: this.environment,
      release: this.release,
      context: {
        ...this.globalContext,
        ...context
      },
      fingerprint: this.generateFingerprint(error)
    }

    this.buffer.push(payload)

    if (this.buffer.length >= 10) {
      this.flush()
    }
  }

  async flush() {
    if (this.buffer.length === 0) return

    const events = [...this.buffer]
    this.buffer = []

    try {
      await fetch(`${this.endpoint}/api/v1/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sentinel-Key': this.apiKey
        },
        body: JSON.stringify({ events })
      })
    } catch (err) {
      // Re-queue on failure
      this.buffer.push(...events)
    }
  }

  generateFingerprint(error) {
    // Simple fingerprinting - will be refined server-side
    const stackLines = error.stack.split('\n').slice(0, 3)
    return hash(error.name + stackLines.join(''))
  }
}
```

#### 3.1.3 Framework Integrations

**Node.js / Express**

```javascript
const Sentinel = require('@sentinel/node')

const sentinel = new Sentinel({
  apiKey: process.env.SENTINEL_API_KEY,
  projectId: 'proj_123',
  environment: process.env.NODE_ENV
})

app.use(sentinel.expressMiddleware())
```

**React**

```javascript
import { SentinelErrorBoundary } from '@sentinel/react'

function App() {
  return (
    <SentinelErrorBoundary apiKey={process.env.REACT_APP_SENTINEL_KEY} projectId="proj_123">
      <YourApp />
    </SentinelErrorBoundary>
  )
}
```

---

### 3.2 Ingestion API

#### 3.2.1 Responsibilities

- Validate API keys
- Sanitize payloads (remove PII)
- Rate limit per project
- Enqueue events for processing
- Return acknowledgment immediately

#### 3.2.2 API Endpoint

**POST /api/v1/events**

Request:

```json
{
  "events": [
    {
      "timestamp": 1707148800000,
      "message": "Cannot read property 'id' of undefined",
      "stack": "TypeError: Cannot read property...\n  at getUserProfile (app.js:45)",
      "type": "TypeError",
      "environment": "production",
      "release": "v1.2.3",
      "context": {
        "user": {
          "id": "user_123"
        },
        "request": {
          "url": "/api/profile",
          "method": "GET"
        }
      },
      "fingerprint": "abc123..."
    }
  ]
}
```

Response:

```json
{
  "accepted": 1,
  "eventIds": ["evt_abc123"]
}
```

#### 3.2.3 Implementation

```javascript
// ingestion-api/routes/events.js
const express = require('express')
const { validateApiKey } = require('../middleware/auth')
const { rateLimiter } = require('../middleware/rateLimit')
const { sanitizePayload } = require('../utils/sanitizer')
const { enqueueEvent } = require('../queue/producer')
const { generateEventId } = require('../utils/id')

const router = express.Router()

router.post('/events', validateApiKey, rateLimiter({ maxPerMinute: 1000 }), async (req, res) => {
  try {
    const { events } = req.body
    const project = req.project // Set by auth middleware

    // Validate payload
    if (!Array.isArray(events) || events.length === 0) {
      return res.status(400).json({ error: 'Invalid payload' })
    }

    if (events.length > 100) {
      return res.status(400).json({ error: 'Too many events in single request' })
    }

    const eventIds = []

    for (const event of events) {
      // Generate unique ID
      const eventId = generateEventId()

      // Sanitize PII
      const sanitized = sanitizePayload(event)

      // Enrich with metadata
      const enriched = {
        ...sanitized,
        eventId,
        projectId: project.id,
        receivedAt: Date.now()
      }

      // Queue for processing
      await enqueueEvent(enriched)

      eventIds.push(eventId)
    }

    res.json({
      accepted: events.length,
      eventIds
    })
  } catch (error) {
    console.error('Ingestion error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

module.exports = router
```

#### 3.2.4 Rate Limiting Strategy

```javascript
// middleware/rateLimit.js
const Redis = require('ioredis')
const redis = new Redis()

function rateLimiter(options) {
  const { maxPerMinute } = options

  return async (req, res, next) => {
    const key = `ratelimit:${req.project.id}:${Math.floor(Date.now() / 60000)}`

    const current = await redis.incr(key)
    await redis.expire(key, 120) // 2 minutes TTL

    if (current > maxPerMinute) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        retryAfter: 60
      })
    }

    res.setHeader('X-RateLimit-Limit', maxPerMinute)
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxPerMinute - current))

    next()
  }
}
```

---

### 3.3 Message Queue (BullMQ + Redis)

#### 3.3.1 Queue Design

**Queues:**

1. `error-ingestion` - Raw events from API
2. `error-grouping` - Events ready for grouping
3. `rca-analysis` - Groups needing RCA
4. `alert-dispatch` - Alerts to send

#### 3.3.2 Queue Producer

```javascript
// queue/producer.js
const { Queue } = require('bullmq')
const Redis = require('ioredis')

const connection = new Redis({
  host: process.env.REDIS_HOST,
  port: 6379,
  maxRetriesPerRequest: null
})

const ingestionQueue = new Queue('error-ingestion', { connection })

async function enqueueEvent(event) {
  await ingestionQueue.add('process-error', event, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000
    },
    removeOnComplete: 100,
    removeOnFail: 1000
  })
}

module.exports = { enqueueEvent }
```

---

### 3.4 Background Workers

#### 3.4.1 Grouping Worker

**Responsibilities:**

- Receive error events from queue
- Compute fingerprint
- Find or create error group
- Update statistics
- Trigger RCA if needed

**Fingerprinting Algorithm:**

```javascript
// workers/grouping/fingerprinter.js
const crypto = require('crypto')

function generateFingerprint(event) {
  const components = []

  // 1. Error type
  components.push(event.type || 'Error')

  // 2. Normalize stack trace
  const normalizedStack = normalizeStackTrace(event.stack)
  components.push(normalizedStack)

  // 3. File path (if available)
  const filePath = extractFilePath(event.stack)
  if (filePath) {
    components.push(filePath)
  }

  const fingerprint = crypto
    .createHash('sha256')
    .update(components.join('|'))
    .digest('hex')
    .substring(0, 16)

  return fingerprint
}

function normalizeStackTrace(stack) {
  if (!stack) return ''

  return stack
    .split('\n')
    .slice(0, 5) // Top 5 frames
    .map((line) => {
      // Remove line numbers and columns
      return line.replace(/:\d+:\d+/g, '')
    })
    .join('\n')
}

function extractFilePath(stack) {
  const match = stack.match(/at .* \((.+?):\d+:\d+\)/)
  return match ? match[1] : null
}
```

**Worker Implementation:**

```javascript
// workers/grouping/worker.js
const { Worker } = require('bullmq')
const { ErrorEvent, ErrorGroup } = require('../../models')
const { generateFingerprint } = require('./fingerprinter')

const worker = new Worker(
  'error-ingestion',
  async (job) => {
    const event = job.data

    // Generate fingerprint
    const fingerprint = generateFingerprint(event)

    // Find or create group
    let group = await ErrorGroup.findOne({
      projectId: event.projectId,
      fingerprint
    })

    if (!group) {
      group = await ErrorGroup.create({
        projectId: event.projectId,
        fingerprint,
        type: event.type,
        message: event.message,
        firstSeen: event.timestamp,
        lastSeen: event.timestamp,
        count: 0,
        status: 'unresolved',
        affectedUsers: new Set()
      })
    }

    // Update group statistics
    group.count += 1
    group.lastSeen = event.timestamp

    if (event.context?.user?.id) {
      group.affectedUsers.add(event.context.user.id)
    }

    await group.save()

    // Store event
    await ErrorEvent.create({
      ...event,
      groupId: group._id,
      fingerprint
    })

    // Check if we need to trigger alerts
    await checkAlertConditions(group, event)

    // Queue for RCA if it's a new group
    if (group.count === 1) {
      await queueForRCA(group._id)
    }
  },
  {
    connection: require('../queue/connection'),
    concurrency: 10
  }
)

module.exports = worker
```

#### 3.4.2 RCA Worker

**Responsibilities:**

- Analyze error patterns
- Check for recent deploys
- Generate root cause hypothesis
- Assign confidence score

```javascript
// workers/rca/worker.js
const { Worker } = require('bullmq')
const { ErrorGroup, Release } = require('../../models')
const { analyzeStackTrace } = require('./analyzer')

const worker = new Worker(
  'rca-analysis',
  async (job) => {
    const { groupId } = job.data

    const group = await ErrorGroup.findById(groupId).populate('events', null, null, {
      limit: 10,
      sort: { timestamp: -1 }
    })

    // Analyze stack traces
    const stackAnalysis = analyzeStackTrace(group.events)

    // Check for recent releases
    const recentRelease = await Release.findOne({
      projectId: group.projectId,
      deployedAt: { $lte: group.firstSeen },
      deployedAt: { $gte: group.firstSeen - 3600000 } // 1 hour before
    }).sort({ deployedAt: -1 })

    // Generate hypothesis
    const rca = {
      suspectedFile: stackAnalysis.topFile,
      suspectedFunction: stackAnalysis.topFunction,
      explanation: generateExplanation(group, stackAnalysis, recentRelease),
      confidence: calculateConfidence(stackAnalysis),
      relatedRelease: recentRelease?._id,
      analyzedAt: Date.now()
    }

    // Update group with RCA
    await ErrorGroup.updateOne({ _id: groupId }, { $set: { rca } })
  },
  {
    connection: require('../queue/connection'),
    concurrency: 5
  }
)

function generateExplanation(group, analysis, release) {
  let explanation = `This error occurs in ${analysis.topFile}`

  if (analysis.topFunction) {
    explanation += ` within the ${analysis.topFunction} function`
  }

  if (release) {
    explanation += `. It appeared shortly after release ${release.version} was deployed.`
  }

  // Add pattern-based insights
  if (analysis.pattern === 'null_reference') {
    explanation += ' The error suggests a null or undefined value is being accessed.'
  } else if (analysis.pattern === 'network') {
    explanation += ' This appears to be a network-related error.'
  }

  return explanation
}

function calculateConfidence(analysis) {
  let score = 0.5 // Base confidence

  if (analysis.stackConsistency > 0.8) score += 0.2
  if (analysis.topFile) score += 0.15
  if (analysis.topFunction) score += 0.15

  return Math.min(score, 1.0)
}

module.exports = worker
```

#### 3.4.3 Alert Worker

```javascript
// workers/alerts/worker.js
const { Worker } = require('bullmq')
const { sendEmail } = require('../../services/email')
const { Alert, Project } = require('../../models')

const worker = new Worker(
  'alert-dispatch',
  async (job) => {
    const { alertType, groupId, projectId } = job.data

    const project = await Project.findById(projectId).populate('team')
    const group = await ErrorGroup.findById(groupId)

    // Check alert rules
    const shouldAlert = await checkAlertRules(project, alertType, group)

    if (!shouldAlert) return

    // Send notification
    await sendEmail({
      to: project.team.email,
      subject: `[Sentinel] ${alertType}: ${group.message}`,
      template: 'error-alert',
      data: {
        errorMessage: group.message,
        errorType: group.type,
        occurrences: group.count,
        affectedUsers: group.affectedUsers.size,
        dashboardUrl: `https://app.sentinel.io/projects/${projectId}/errors/${groupId}`
      }
    })

    // Log alert
    await Alert.create({
      projectId,
      groupId,
      type: alertType,
      sentAt: Date.now()
    })
  },
  {
    connection: require('../queue/connection'),
    concurrency: 20
  }
)

async function checkAlertRules(project, alertType, group) {
  // Check if already alerted recently
  const recentAlert = await Alert.findOne({
    projectId: project._id,
    groupId: group._id,
    type: alertType,
    sentAt: { $gte: Date.now() - 3600000 } // Last hour
  })

  if (recentAlert) return false

  // Check project alert settings
  if (!project.alertSettings[alertType]?.enabled) return false

  return true
}

module.exports = worker
```

---

### 3.5 Dashboard API

#### 3.5.1 Key Endpoints

**GET /api/v1/projects/:projectId/errors**

```javascript
router.get('/projects/:projectId/errors', auth, async (req, res) => {
  const { status, environment, sort = '-lastSeen' } = req.query
  const { projectId } = req.params

  const query = { projectId }

  if (status) query.status = status
  if (environment) query.environment = environment

  const groups = await ErrorGroup.find(query).sort(sort).limit(50).lean()

  res.json({ groups })
})
```

**GET /api/v1/errors/:groupId**

```javascript
router.get('/errors/:groupId', auth, async (req, res) => {
  const group = await ErrorGroup.findById(req.params.groupId).populate('rca').lean()

  if (!group) {
    return res.status(404).json({ error: 'Not found' })
  }

  // Get sample events
  const events = await ErrorEvent.find({ groupId: group._id })
    .sort({ timestamp: -1 })
    .limit(20)
    .lean()

  res.json({
    group,
    events
  })
})
```

**GET /api/v1/projects/:projectId/stats**

```javascript
router.get('/projects/:projectId/stats', auth, async (req, res) => {
  const { projectId } = req.params
  const { period = '24h' } = req.query

  const since = Date.now() - parsePeriod(period)

  const stats = await ErrorGroup.aggregate([
    { $match: { projectId, lastSeen: { $gte: since } } },
    {
      $group: {
        _id: null,
        totalErrors: { $sum: '$count' },
        uniqueErrors: { $sum: 1 },
        affectedUsers: { $addToSet: '$affectedUsers' }
      }
    }
  ])

  res.json(stats[0] || {})
})
```

---

### 3.6 Database Schema

#### 3.6.1 MongoDB Collections

**Projects**

```javascript
{
  _id: ObjectId,
  name: String,
  slug: String,
  apiKey: String, // Hashed
  createdAt: Date,
  ownerId: ObjectId,
  teamMembers: [ObjectId],
  plan: String, // 'free' | 'pro'
  alertSettings: {
    newError: { enabled: Boolean },
    spike: { enabled: Boolean, threshold: Number },
    regression: { enabled: Boolean }
  }
}
```

**ErrorGroups**

```javascript
{
  _id: ObjectId,
  projectId: ObjectId,
  fingerprint: String, // Indexed
  type: String,
  message: String,
  firstSeen: Date,
  lastSeen: Date,
  count: Number,
  status: String, // 'unresolved' | 'resolved' | 'ignored'
  affectedUsers: [String], // User IDs
  environments: [String],
  releases: [String],
  rca: {
    suspectedFile: String,
    suspectedFunction: String,
    explanation: String,
    confidence: Number,
    relatedRelease: ObjectId,
    analyzedAt: Date
  },
  assignedTo: ObjectId,
  tags: [String]
}

// Indexes
db.errorGroups.createIndex({ projectId: 1, fingerprint: 1 }, { unique: true })
db.errorGroups.createIndex({ projectId: 1, lastSeen: -1 })
db.errorGroups.createIndex({ projectId: 1, status: 1 })
```

**ErrorEvents**

```javascript
{
  _id: ObjectId,
  eventId: String, // Unique
  groupId: ObjectId,
  projectId: ObjectId,
  fingerprint: String,
  timestamp: Date,
  receivedAt: Date,
  message: String,
  stack: String,
  type: String,
  environment: String,
  release: String,
  context: {
    user: {
      id: String,
      // No email or name (PII)
    },
    request: {
      url: String,
      method: String,
      headers: Object
    },
    browser: {
      name: String,
      version: String
    },
    os: {
      name: String,
      version: String
    }
  }
}

// Indexes
db.errorEvents.createIndex({ eventId: 1 }, { unique: true })
db.errorEvents.createIndex({ groupId: 1, timestamp: -1 })
db.errorEvents.createIndex({ projectId: 1, timestamp: -1 })
db.errorEvents.createIndex({ timestamp: 1 }, { expireAfterSeconds: 2592000 }) // 30 day TTL
```

**Releases**

```javascript
{
  _id: ObjectId,
  projectId: ObjectId,
  version: String,
  deployedAt: Date,
  environment: String,
  commits: [String],
  deployer: String
}
```

**Alerts**

```javascript
{
  _id: ObjectId,
  projectId: ObjectId,
  groupId: ObjectId,
  type: String, // 'new_error' | 'spike' | 'regression'
  sentAt: Date,
  channel: String // 'email' | 'slack' | 'webhook'
}
```

---

## 4. Data Flow

### 4.1 Error Ingestion Flow

```
1. SDK captures error
   ↓
2. SDK batches & sends to Ingestion API
   ↓
3. API validates, sanitizes, enqueues
   ↓
4. Grouping Worker processes event
   ↓
5. Worker computes fingerprint
   ↓
6. Worker finds/creates ErrorGroup
   ↓
7. Worker stores ErrorEvent
   ↓
8. Worker updates group stats
   ↓
9. Worker triggers alert check
   ↓
10. Alert Worker sends notification (if needed)
    ↓
11. RCA Worker analyzes (for new groups)
    ↓
12. Dashboard shows updated data
```

### 4.2 Query Flow

```
1. User opens dashboard
   ↓
2. Frontend fetches /api/v1/projects/:id/errors
   ↓
3. API queries ErrorGroups collection
   ↓
4. Results returned with pagination
   ↓
5. User clicks on error group
   ↓
6. Frontend fetches /api/v1/errors/:groupId
   ↓
7. API fetches group + sample events
   ↓
8. Frontend renders details + RCA
```

---

## 5. Scalability & Performance

### 5.1 Scaling Strategy

| Component        | Current         | Scale to 100K events/hour | Scale to 1M events/hour |
| ---------------- | --------------- | ------------------------- | ----------------------- |
| Ingestion API    | 1 instance      | 3-5 instances             | 10-15 instances         |
| Grouping Workers | 2 workers       | 10 workers                | 50 workers              |
| RCA Workers      | 1 worker        | 5 workers                 | 20 workers              |
| Redis            | Single instance | Redis Cluster (3 nodes)   | Redis Cluster (6 nodes) |
| MongoDB          | Replica set (3) | Replica set + Sharding    | Sharded cluster         |

### 5.2 Caching Strategy

**Redis Cache Layers:**

1. **API Key validation cache** (TTL: 5 min)
2. **Project metadata cache** (TTL: 10 min)
3. **Dashboard query cache** (TTL: 30 sec)
4. **Frequently accessed groups** (TTL: 5 min)

```javascript
// Example: Cached project lookup
async function getProject(apiKey) {
  const cacheKey = `project:${apiKey}`

  let project = await redis.get(cacheKey)
  if (project) return JSON.parse(project)

  project = await Project.findOne({ apiKey: hashApiKey(apiKey) })

  if (project) {
    await redis.setex(cacheKey, 300, JSON.stringify(project))
  }

  return project
}
```

### 5.3 Database Optimization

**Indexes:**

- Compound index on `projectId + fingerprint` for fast group lookup
- Time-series index on `timestamp` for event queries
- TTL index on ErrorEvents for automatic deletion

**Query Patterns:**

```javascript
// Optimized group listing
db.errorGroups
  .find({
    projectId: 'proj_123',
    status: 'unresolved'
  })
  .sort({ lastSeen: -1 })
  .limit(50)
  .hint({ projectId: 1, lastSeen: -1 })
```

---

## 6. Security

### 6.1 Authentication & Authorization

**API Key Management:**

- API keys stored as bcrypt hashes
- Separate keys per project
- Key rotation supported
- Keys scoped to specific permissions (ingest only, read only, admin)

**JWT for Dashboard:**

```javascript
// Login flow
POST /api/v1/auth/login
{
  "email": "user@example.com",
  "password": "..."
}

Response:
{
  "token": "eyJhbGc...",
  "user": { ... }
}

// Token includes:
{
  userId: "...",
  exp: 1707235200,
  iat: 1707148800
}
```

### 6.2 Data Sanitization

```javascript
// utils/sanitizer.js
function sanitizePayload(event) {
  const sanitized = { ...event }

  // Remove PII from context
  if (sanitized.context?.user) {
    delete sanitized.context.user.email
    delete sanitized.context.user.name
    delete sanitized.context.user.ip
  }

  // Redact sensitive headers
  if (sanitized.context?.request?.headers) {
    delete sanitized.context.request.headers.authorization
    delete sanitized.context.request.headers.cookie
  }

  // Truncate large payloads
  if (sanitized.stack?.length > 10000) {
    sanitized.stack = sanitized.stack.substring(0, 10000) + '...[truncated]'
  }

  return sanitized
}
```

### 6.3 Rate Limiting

**Levels:**

1. **Per-project** (based on plan)
2. **Per-IP** (DDoS protection)
3. **Global** (system protection)

**Implementation:**

```javascript
// Sliding window rate limiter
async function checkRateLimit(projectId, limit) {
  const now = Date.now()
  const window = 60000 // 1 minute
  const key = `ratelimit:${projectId}:${Math.floor(now / window)}`

  const count = await redis.incr(key)
  await redis.expire(key, 120)

  return count <= limit
}
```

---

## 7. Monitoring & Observability

### 7.1 System Metrics

**Key Metrics:**

- Ingestion API latency (p50, p95, p99)
- Queue depth (per queue)
- Worker processing time
- Database query latency
- Error rate per component

**Tools:**

- Prometheus for metrics collection
- Grafana for dashboards
- Alertmanager for internal alerts

### 7.2 Health Checks

```javascript
// API health endpoint
app.get('/health', async (req, res) => {
  const checks = {
    api: 'ok',
    database: await checkMongo(),
    redis: await checkRedis(),
    queue: await checkQueue()
  }

  const healthy = Object.values(checks).every((v) => v === 'ok')

  res.status(healthy ? 200 : 503).json(checks)
})
```

### 7.3 Logging

**Structured Logging:**

```javascript
logger.info('Event ingested', {
  eventId: 'evt_123',
  projectId: 'proj_456',
  fingerprint: 'abc...',
  duration: 45
})
```

**Log Levels:**

- ERROR: System errors, failures
- WARN: Retries, degraded performance
- INFO: Normal operations
- DEBUG: Detailed debugging (disabled in prod)

---

## 8. Deployment Architecture

### 8.1 Infrastructure

**Components:**

```
┌─────────────────────────────────────────┐
│          Load Balancer (Nginx)          │
└────────────┬────────────────────────────┘
             │
     ┌───────┴────────┐
     ▼                ▼
┌─────────┐      ┌─────────┐
│ API Pod │      │ API Pod │
│  (K8s)  │      │  (K8s)  │
└─────────┘      └─────────┘
     │                │
     └───────┬────────┘
             ▼
     ┌──────────────┐
     │  Redis Cluster │
     └──────────────┘
             │
     ┌───────┴────────┐
     ▼                ▼
┌──────────┐    ┌──────────┐
│ Worker   │    │ Worker   │
│ Pod (K8s)│    │ Pod (K8s)│
└──────────┘    └──────────┘
     │                │
     └───────┬────────┘
             ▼
     ┌──────────────┐
     │ MongoDB      │
     │ Replica Set  │
     └──────────────┘
```

### 8.2 Container Configuration

**API Service (Dockerfile):**

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000

CMD ["node", "src/api/index.js"]
```

**Kubernetes Deployment:**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: sentinel-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: sentinel-api
  template:
    metadata:
      labels:
        app: sentinel-api
    spec:
      containers:
        - name: api
          image: sentinel/api:latest
          ports:
            - containerPort: 3000
          env:
            - name: MONGO_URI
              valueFrom:
                secretKeyRef:
                  name: sentinel-secrets
                  key: mongo-uri
            - name: REDIS_HOST
              value: redis-service
          resources:
            requests:
              memory: '256Mi'
              cpu: '250m'
            limits:
              memory: '512Mi'
              cpu: '500m'
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 10
```

### 8.3 Environment Configuration

```bash
# Production
NODE_ENV=production
MONGO_URI=mongodb://mongo1,mongo2,mongo3/sentinel?replicaSet=rs0
REDIS_HOST=redis-cluster
REDIS_PORT=6379
API_PORT=3000
CORS_ORIGIN=https://app.sentinel.io
JWT_SECRET=<secret>
SMTP_HOST=smtp.sendgrid.net
SMTP_USER=apikey
SMTP_PASS=<secret>
```

---

## 9. Disaster Recovery

### 9.1 Backup Strategy

**MongoDB Backups:**

- Continuous backup via MongoDB Atlas / Ops Manager
- Point-in-time recovery enabled
- Daily snapshots retained for 30 days

**Redis:**

- RDB snapshots every 6 hours
- AOF enabled for durability
- Replica for failover

### 9.2 Failover Procedures

**API Failure:**

- Kubernetes auto-restarts failed pods
- Load balancer routes to healthy instances
- No data loss (stateless services)

**Database Failure:**

- MongoDB replica set auto-failover
- New primary elected within 10-30 seconds
- Clients reconnect automatically

**Queue Failure:**

- Redis Sentinel for automatic failover
- Workers reconnect on failure
- Jobs retried from queue

---

## 10. Development Workflow

### 10.1 Local Development

```bash
# Clone repo
git clone https://github.com/yourorg/sentinel.git
cd sentinel

# Install dependencies
npm install

# Start dependencies (Docker Compose)
docker-compose up -d

# Start API
npm run dev:api

# Start workers
npm run dev:workers

# Start frontend
cd web && npm run dev
```

**docker-compose.yml:**

```yaml
version: '3.8'
services:
  mongo:
    image: mongo:7
    ports:
      - '27017:27017'
    volumes:
      - mongo-data:/data/db

  redis:
    image: redis:7-alpine
    ports:
      - '6379:6379'

volumes:
  mongo-data:
```

### 10.2 Testing Strategy

**Unit Tests:**

```javascript
// tests/fingerprinter.test.js
describe('Fingerprinter', () => {
  test('generates consistent fingerprint', () => {
    const error1 = { type: 'TypeError', stack: 'at foo (bar.js:10)' }
    const error2 = { type: 'TypeError', stack: 'at foo (bar.js:10)' }

    expect(generateFingerprint(error1)).toBe(generateFingerprint(error2))
  })

  test('different errors get different fingerprints', () => {
    const error1 = { type: 'TypeError', stack: 'at foo (bar.js:10)' }
    const error2 = { type: 'ReferenceError', stack: 'at baz (qux.js:20)' }

    expect(generateFingerprint(error1)).not.toBe(generateFingerprint(error2))
  })
})
```

**Integration Tests:**

```javascript
// tests/integration/ingestion.test.js
describe('Ingestion API', () => {
  test('accepts valid error event', async () => {
    const response = await request(app)
      .post('/api/v1/events')
      .set('X-Sentinel-Key', testApiKey)
      .send({
        events: [
          {
            timestamp: Date.now(),
            message: 'Test error',
            stack: 'Error: Test\n  at test.js:1',
            type: 'Error'
          }
        ]
      })

    expect(response.status).toBe(200)
    expect(response.body.accepted).toBe(1)
  })
})
```

---

## 11. Migration & Rollout Plan

### Phase 1: Alpha (Week 1-2)

- Deploy basic ingestion + grouping
- Internal testing only
- Manual RCA

### Phase 2: Private Beta (Week 3-6)

- Invite 10-20 friendly users
- Add dashboard
- Basic alerts
- Gather feedback

### Phase 3: Public Beta (Week 7-10)

- Open signups
- Automated RCA
- Pricing tiers
- Documentation

### Phase 4: GA (Week 11+)

- Production-ready
- SLA commitments
- Support channels

---

## 12. Future Enhancements (Post-MVP)

### 12.1 Source Maps

- Upload source maps for minified code
- Show original code in stack traces
- Privacy: source maps stored securely, not exposed to clients

### 12.2 Performance Monitoring

- Track API response times
- Database query performance
- Frontend rendering metrics

### 12.3 Advanced RCA

- Machine learning for pattern detection
- Historical analysis
- Suggested fixes from knowledge base

### 12.4 Integrations

- GitHub issue auto-creation
- Slack/Discord notifications
- Jira sync
- PagerDuty escalation

---

## 13. Appendix

### 13.1 API Reference

See separate API documentation at `/docs/api.md`

### 13.2 Glossary

- **Event**: Single error occurrence
- **Group**: Collection of similar events
- **Fingerprint**: Hash identifying error uniqueness
- **RCA**: Root Cause Analysis
- **Release**: Deployment version

### 13.3 Dependencies

**Runtime:**

- Node.js 20+
- MongoDB 7+
- Redis 7+
- React 18+

**Libraries:**

- express: Web framework
- bullmq: Queue management
- mongoose: MongoDB ORM
- ioredis: Redis client
- bcrypt: Password hashing
- jsonwebtoken: JWT auth

---

## Document Metadata

**Version**: 1.0  
**Last Updated**: February 5, 2026  
**Author**: Engineering Team  
**Status**: Draft

---

**End of System Design Document**
