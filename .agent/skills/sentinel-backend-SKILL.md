---
name: sentinel-backend
description: Expert guidance for building the Sentinel backend API and workers. Use this skill when implementing any Node.js backend components including Express routes, MongoDB models, BullMQ workers, authentication, rate limiting, or any server-side code for the Sentinel error monitoring platform.
---

# Sentinel Backend Development Skill

## Purpose

This skill provides battle-tested patterns and anti-patterns for building Sentinel's backend services. It ensures consistency, performance, and reliability across all Node.js components.

## Architecture Principles

### 1. Separation of Concerns

```javascript
// ✅ GOOD: Clean separation
// routes/errors.js - Handle HTTP
router.get('/errors/:id', auth, async (req, res) => {
  const error = await ErrorService.getById(req.params.id)
  res.json({ error })
})

// services/ErrorService.js - Business logic
class ErrorService {
  static async getById(id) {
    const error = await ErrorGroup.findById(id)
    if (!error) throw new NotFoundError('Error not found')
    return error
  }
}

// ❌ BAD: Business logic in routes
router.get('/errors/:id', auth, async (req, res) => {
  const error = await ErrorGroup.findById(req.params.id)
  if (!error) {
    return res.status(404).json({ error: 'Not found' })
  }
  // More business logic here...
})
```

### 2. Error Handling Pattern

```javascript
// utils/errors.js
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message)
    this.statusCode = statusCode
    this.isOperational = true
  }
}

class ValidationError extends AppError {
  constructor(message) {
    super(message, 400)
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(message, 404)
  }
}

// middleware/errorHandler.js
function errorHandler(err, req, res, next) {
  // Log error
  logger.error('Error:', {
    message: err.message,
    stack: err.stack,
    requestId: req.id
  })

  // Operational errors (expected)
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code || 'error',
        message: err.message,
        requestId: req.id
      }
    })
  }

  // Programming errors (bugs) - don't leak details
  res.status(500).json({
    error: {
      code: 'internal_error',
      message: 'An unexpected error occurred',
      requestId: req.id
    }
  })
}

// ✅ GOOD: Using error classes
async function getUser(id) {
  const user = await User.findById(id)
  if (!user) throw new NotFoundError('User not found')
  return user
}

// ❌ BAD: Generic errors
async function getUser(id) {
  const user = await User.findById(id)
  if (!user) throw new Error('Not found') // No context!
  return user
}
```

### 3. Async/Await Best Practices

```javascript
// ✅ GOOD: Proper async error handling
router.post(
  '/events',
  asyncHandler(async (req, res) => {
    const result = await EventService.ingest(req.body)
    res.json(result)
  })
)

// asyncHandler wrapper
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

// ❌ BAD: No error handling
router.post('/events', async (req, res) => {
  const result = await EventService.ingest(req.body) // If this throws, app crashes!
  res.json(result)
})

// ❌ BAD: Mixing callbacks and promises
router.get('/data', (req, res) => {
  getData()
    .then((data) => {
      res.json(data)
    })
    .catch((err) => {
      res.status(500).json({ error: err.message })
    })
})
```

## MongoDB Patterns

### Model Definition

```javascript
// models/ErrorGroup.js
const mongoose = require('mongoose')

const errorGroupSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true
    },
    fingerprint: {
      type: String,
      required: true,
      index: true
    },
    type: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    count: {
      type: Number,
      default: 0,
      index: true
    },
    status: {
      type: String,
      enum: ['unresolved', 'resolved', 'ignored'],
      default: 'unresolved',
      index: true
    },
    firstSeen: {
      type: Date,
      required: true,
      index: true
    },
    lastSeen: {
      type: Date,
      required: true,
      index: true
    },
    affectedUsers: [
      {
        type: String
      }
    ],
    rca: {
      suspectedFile: String,
      suspectedFunction: String,
      explanation: String,
      confidence: Number,
      analyzedAt: Date
    }
  },
  {
    timestamps: true
  }
)

// Compound indexes for common queries
errorGroupSchema.index({ projectId: 1, fingerprint: 1 }, { unique: true })
errorGroupSchema.index({ projectId: 1, status: 1, lastSeen: -1 })
errorGroupSchema.index({ projectId: 1, count: -1 })

// Virtual for affected user count
errorGroupSchema.virtual('affectedUserCount').get(function () {
  return this.affectedUsers.length
})

// Instance methods
errorGroupSchema.methods.incrementCount = function () {
  this.count++
  this.lastSeen = new Date()
  return this.save()
}

// Static methods for common queries
errorGroupSchema.statics.findByProject = function (projectId, options = {}) {
  const query = this.find({ projectId })

  if (options.status) {
    query.where('status').equals(options.status)
  }

  if (options.environment) {
    query.where('environments').in([options.environment])
  }

  return query.sort(options.sort || { lastSeen: -1 }).limit(options.limit || 50)
}

module.exports = mongoose.model('ErrorGroup', errorGroupSchema)
```

### Query Optimization

```javascript
// ✅ GOOD: Use lean() for read-only operations
const errors = await ErrorGroup.find({ projectId })
  .select('type message count lastSeen')
  .lean()
  .limit(50)

// ✅ GOOD: Use projection to limit fields
const error = await ErrorGroup.findById(id).select('-__v -createdAt -updatedAt')

// ✅ GOOD: Use hint for complex queries
const errors = await ErrorGroup.find({ projectId, status: 'unresolved' })
  .sort({ lastSeen: -1 })
  .hint({ projectId: 1, status: 1, lastSeen: -1 })
  .limit(50)

// ❌ BAD: No projection (fetches everything)
const errors = await ErrorGroup.find({ projectId })

// ❌ BAD: N+1 queries
const groups = await ErrorGroup.find({ projectId })
for (const group of groups) {
  const events = await ErrorEvent.find({ groupId: group._id }) // N queries!
}

// ✅ GOOD: Use aggregation
const groupsWithEvents = await ErrorGroup.aggregate([
  { $match: { projectId } },
  {
    $lookup: {
      from: 'errorevents',
      localField: '_id',
      foreignField: 'groupId',
      as: 'events',
      pipeline: [{ $sort: { timestamp: -1 } }, { $limit: 5 }]
    }
  }
])
```

## BullMQ Worker Patterns

### Worker Setup

```javascript
// workers/grouping/worker.js
const { Worker } = require('bullmq')
const connection = require('../config/redis')
const logger = require('../utils/logger')

const worker = new Worker(
  'error-ingestion',
  async (job) => {
    const { eventId, data } = job.data

    logger.info('Processing event', { eventId, jobId: job.id })

    try {
      // Process the event
      const result = await processEvent(data)

      // Return result (stored in job.returnvalue)
      return result
    } catch (error) {
      logger.error('Event processing failed', {
        eventId,
        jobId: job.id,
        error: error.message
      })
      throw error // BullMQ will retry
    }
  },
  {
    connection,
    concurrency: 10,
    limiter: {
      max: 100,
      duration: 1000
    },
    lockDuration: 30000, // 30 seconds
    removeOnComplete: {
      count: 100 // Keep last 100 completed jobs
    },
    removeOnFail: {
      count: 1000 // Keep last 1000 failed jobs
    }
  }
)

// Event handlers
worker.on('completed', (job) => {
  logger.info('Job completed', { jobId: job.id })
})

worker.on('failed', (job, err) => {
  logger.error('Job failed', {
    jobId: job?.id,
    error: err.message,
    attempts: job?.attemptsMade
  })
})

worker.on('error', (err) => {
  logger.error('Worker error', { error: err.message })
})

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, closing worker')
  await worker.close()
  process.exit(0)
})

module.exports = worker
```

### Queue Producer

```javascript
// queue/producer.js
const { Queue } = require('bullmq')
const connection = require('../config/redis')

const ingestionQueue = new Queue('error-ingestion', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000
    },
    removeOnComplete: 100,
    removeOnFail: 1000
  }
})

async function enqueueEvent(event) {
  // Add idempotency
  const jobId = `event-${event.eventId}`

  try {
    await ingestionQueue.add('process-event', event, {
      jobId, // Prevents duplicates
      priority: event.environment === 'production' ? 1 : 2
    })

    logger.info('Event enqueued', { eventId: event.eventId })
  } catch (error) {
    logger.error('Failed to enqueue event', {
      eventId: event.eventId,
      error: error.message
    })
    throw error
  }
}

module.exports = { enqueueEvent }
```

## Authentication & Security

### API Key Validation Middleware

```javascript
// middleware/auth.js
const crypto = require('crypto')
const { RateLimiterRedis } = require('rate-limiter-flexible')
const redis = require('../config/redis')
const Project = require('../models/Project')

// Hash API key (for storage)
function hashApiKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex')
}

// API key validation
async function validateApiKey(req, res, next) {
  try {
    const apiKey = req.headers['x-sentinel-key']

    if (!apiKey) {
      return res.status(401).json({
        error: {
          code: 'missing_api_key',
          message: 'API key is required'
        }
      })
    }

    // Check cache first
    const cacheKey = `apikey:${apiKey}`
    let project = await redis.get(cacheKey)

    if (project) {
      req.project = JSON.parse(project)
      return next()
    }

    // Query database
    const hashedKey = hashApiKey(apiKey)
    project = await Project.findOne({ apiKey: hashedKey }).select('_id name plan').lean()

    if (!project) {
      return res.status(401).json({
        error: {
          code: 'invalid_api_key',
          message: 'Invalid API key'
        }
      })
    }

    // Cache for 5 minutes
    await redis.setex(cacheKey, 300, JSON.stringify(project))

    req.project = project
    next()
  } catch (error) {
    logger.error('API key validation error', { error: error.message })
    next(error)
  }
}

// JWT validation for dashboard
const jwt = require('jsonwebtoken')

async function validateJWT(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1]

    if (!token) {
      return res.status(401).json({
        error: {
          code: 'missing_token',
          message: 'Authentication token is required'
        }
      })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // Check if user still exists
    const user = await User.findById(decoded.userId).select('-password')

    if (!user) {
      return res.status(401).json({
        error: {
          code: 'invalid_token',
          message: 'Invalid authentication token'
        }
      })
    }

    req.user = user
    next()
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: {
          code: 'token_expired',
          message: 'Authentication token has expired'
        }
      })
    }

    return res.status(401).json({
      error: {
        code: 'invalid_token',
        message: 'Invalid authentication token'
      }
    })
  }
}

module.exports = { validateApiKey, validateJWT, hashApiKey }
```

### Rate Limiting

```javascript
// middleware/rateLimit.js
const { RateLimiterRedis } = require('rate-limiter-flexible')
const redis = require('../config/redis')

const rateLimiters = new Map()

function getRateLimiter(plan) {
  if (!rateLimiters.has(plan)) {
    const config = {
      free: { points: 1000, duration: 60 },
      pro: { points: 10000, duration: 60 }
    }[plan] || { points: 100, duration: 60 }

    rateLimiters.set(
      plan,
      new RateLimiterRedis({
        storeClient: redis,
        keyPrefix: `ratelimit:${plan}`,
        points: config.points,
        duration: config.duration
      })
    )
  }

  return rateLimiters.get(plan)
}

async function rateLimit(req, res, next) {
  try {
    const limiter = getRateLimiter(req.project.plan)
    const key = req.project._id.toString()

    const rateLimitRes = await limiter.consume(key, 1)

    // Set headers
    res.setHeader('X-RateLimit-Limit', limiter.points)
    res.setHeader('X-RateLimit-Remaining', rateLimitRes.remainingPoints)
    res.setHeader('X-RateLimit-Reset', new Date(Date.now() + rateLimitRes.msBeforeNext))

    next()
  } catch (error) {
    if (error instanceof Error) {
      return next(error)
    }

    // Rate limit exceeded
    res.setHeader('X-RateLimit-Limit', error.points)
    res.setHeader('X-RateLimit-Remaining', 0)
    res.setHeader('X-RateLimit-Reset', new Date(Date.now() + error.msBeforeNext))
    res.setHeader('Retry-After', Math.ceil(error.msBeforeNext / 1000))

    res.status(429).json({
      error: {
        code: 'rate_limit_exceeded',
        message: 'Rate limit exceeded',
        retryAfter: Math.ceil(error.msBeforeNext / 1000)
      }
    })
  }
}

module.exports = { rateLimit }
```

## Input Validation

```javascript
// Use Joi for validation
const Joi = require('joi')

// schemas/event.js
const eventSchema = Joi.object({
  events: Joi.array()
    .items(
      Joi.object({
        timestamp: Joi.number().integer().required(),
        message: Joi.string().max(500).required(),
        stack: Joi.string().max(10000).required(),
        type: Joi.string().max(100).required(),
        environment: Joi.string().max(50),
        release: Joi.string().max(100),
        context: Joi.object({
          user: Joi.object({
            id: Joi.string().max(100)
          }),
          request: Joi.object({
            url: Joi.string().max(500),
            method: Joi.string().max(10)
          }),
          tags: Joi.object()
            .pattern(
              Joi.string(),
              Joi.alternatives().try(Joi.string(), Joi.number(), Joi.boolean())
            )
            .max(20)
        })
      })
    )
    .min(1)
    .max(100)
    .required()
})

// middleware/validate.js
function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true
    })

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message
      }))

      return res.status(400).json({
        error: {
          code: 'validation_error',
          message: 'Request validation failed',
          errors
        }
      })
    }

    req.body = value
    next()
  }
}

// Usage
router.post(
  '/events',
  validateApiKey,
  validate(eventSchema),
  rateLimit,
  asyncHandler(async (req, res) => {
    const result = await EventService.ingest(req.body, req.project)
    res.json(result)
  })
)
```

## Logging

```javascript
// config/logger.js
const winston = require('winston')

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'sentinel-api',
    environment: process.env.NODE_ENV
  },
  transports: [
    // Write to console
    new winston.transports.Console({
      format: winston.format.combine(winston.format.colorize(), winston.format.simple())
    }),
    // Write to file
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error'
    }),
    new winston.transports.File({
      filename: 'logs/combined.log'
    })
  ]
})

// Add request ID middleware
const { v4: uuidv4 } = require('uuid')

function requestId(req, res, next) {
  req.id = uuidv4()
  res.setHeader('X-Request-ID', req.id)
  next()
}

// Request logging middleware
function requestLogger(req, res, next) {
  const start = Date.now()

  res.on('finish', () => {
    const duration = Date.now() - start

    logger.info('Request', {
      requestId: req.id,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration,
      userAgent: req.headers['user-agent']
    })
  })

  next()
}

module.exports = { logger, requestId, requestLogger }
```

## Testing Patterns

```javascript
// tests/integration/events.test.js
const request = require('supertest')
const app = require('../../src/app')
const { setupTestDB, teardownTestDB } = require('../helpers/db')
const Project = require('../../src/models/Project')

describe('POST /api/v1/events', () => {
  let testProject
  let apiKey

  beforeAll(async () => {
    await setupTestDB()
  })

  afterAll(async () => {
    await teardownTestDB()
  })

  beforeEach(async () => {
    // Create test project
    testProject = await Project.create({
      name: 'Test Project',
      apiKey: 'hashed_key_123',
      plan: 'pro'
    })

    apiKey = 'test_key_123'
  })

  afterEach(async () => {
    await Project.deleteMany({})
  })

  test('should accept valid error event', async () => {
    const response = await request(app)
      .post('/api/v1/events')
      .set('X-Sentinel-Key', apiKey)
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
    expect(response.body.eventIds).toHaveLength(1)
  })

  test('should reject invalid API key', async () => {
    const response = await request(app)
      .post('/api/v1/events')
      .set('X-Sentinel-Key', 'invalid_key')
      .send({ events: [] })

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('invalid_api_key')
  })

  test('should enforce rate limits', async () => {
    // Make many requests
    const requests = Array(1001)
      .fill(null)
      .map(() =>
        request(app)
          .post('/api/v1/events')
          .set('X-Sentinel-Key', apiKey)
          .send({
            events: [
              {
                timestamp: Date.now(),
                message: 'Test',
                stack: 'Error',
                type: 'Error'
              }
            ]
          })
      )

    const responses = await Promise.all(requests)
    const rateLimited = responses.filter((r) => r.status === 429)

    expect(rateLimited.length).toBeGreaterThan(0)
  })
})
```

## Common Anti-Patterns to Avoid

### ❌ No error handling

```javascript
router.get('/data', async (req, res) => {
  const data = await fetchData() // What if this throws?
  res.json(data)
})
```

### ❌ Blocking operations

```javascript
const fs = require('fs') // ❌ Don't use sync version
const data = fs.readFileSync('file.txt') // Blocks event loop!

// ✅ Use async version
const fs = require('fs').promises
const data = await fs.readFile('file.txt', 'utf8')
```

### ❌ Memory leaks

```javascript
// ❌ Not cleaning up listeners
function setupWorker() {
  const worker = new Worker('queue')
  // Missing: worker.close() on shutdown
}

// ✅ Proper cleanup
let worker
async function setupWorker() {
  worker = new Worker('queue')

  process.on('SIGTERM', async () => {
    await worker.close()
    process.exit(0)
  })
}
```

### ❌ Exposing sensitive data

```javascript
// ❌ Leaking error details
catch (error) {
  res.status(500).json({ error: error.stack }) // Exposes internals!
}

// ✅ Generic error message
catch (error) {
  logger.error('Error', { error })
  res.status(500).json({
    error: {
      code: 'internal_error',
      message: 'An unexpected error occurred'
    }
  })
}
```

## Checklist for Every Endpoint

- [ ] Error handling with try-catch or asyncHandler
- [ ] Input validation with Joi
- [ ] Authentication (API key or JWT)
- [ ] Rate limiting
- [ ] Request logging
- [ ] Response with proper status codes
- [ ] Structured error responses
- [ ] Tests (unit + integration)

## References

- Express.js best practices: https://expressjs.com/en/advanced/best-practice-performance.html
- Mongoose performance: https://mongoosejs.com/docs/guide.html#indexes
- BullMQ guide: https://docs.bullmq.io/
- Node.js security: https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html
