---
name: sentinel-bullmq
description: Expert guidance for BullMQ background workers in Sentinel. Use when implementing job queues, workers, and async processing.
---

# Sentinel BullMQ Workers Skill

## Architecture Overview

```
Ingestion API → Redis Queue → Workers → MongoDB

Queues:
├── error-processing    # Group errors, compute fingerprint
├── rca-analysis        # Root cause analysis (LLM calls)
└── alerts              # Send notifications
```

---

## Redis Connection Setup

```javascript
// config/redis.js
const Redis = require('ioredis')

const redisConnection = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: false
})

redisConnection.on('error', (err) => {
  console.error('Redis connection error:', err)
})

redisConnection.on('connect', () => {
  console.log('Redis connected')
})

module.exports = { redisConnection }
```

---

## Queue Setup

```javascript
// queues/index.js
const { Queue } = require('bullmq')
const { redisConnection } = require('../config/redis')

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000 // 1s, 2s, 4s
  },
  removeOnComplete: { count: 1000 }, // Keep last 1000
  removeOnFail: { count: 5000 } // Keep last 5000 failed
}

// Error processing queue
const errorQueue = new Queue('error-processing', {
  connection: redisConnection,
  defaultJobOptions
})

// RCA queue (lower priority, can be slow)
const rcaQueue = new Queue('rca-analysis', {
  connection: redisConnection,
  defaultJobOptions: {
    ...defaultJobOptions,
    attempts: 2,
    timeout: 30000 // 30 second timeout for LLM calls
  }
})

// Alerts queue
const alertQueue = new Queue('alerts', {
  connection: redisConnection,
  defaultJobOptions
})

module.exports = { errorQueue, rcaQueue, alertQueue }
```

---

## Worker Pattern

```javascript
// workers/error.worker.js
const { Worker } = require('bullmq')
const { redisConnection } = require('../config/redis')
const { logger } = require('../config/logger')
const ErrorService = require('../services/error.service')

const errorWorker = new Worker(
  'error-processing',
  async (job) => {
    const { eventId, projectId, payload } = job.data

    logger.info('Processing error event', { eventId, projectId })

    try {
      // 1. Compute fingerprint
      const fingerprint = ErrorService.computeFingerprint(payload)

      // 2. Find or create error group
      const group = await ErrorService.findOrCreateGroup(projectId, fingerprint, {
        type: payload.exception?.type,
        message: payload.exception?.message
      })

      // 3. Create error event
      const event = await ErrorService.createEvent({
        eventId,
        projectId,
        groupId: group._id,
        ...payload
      })

      // 4. Update group stats
      await ErrorService.updateGroupStats(group._id, event)

      // 5. Check if alert needed
      if (group.count === 1) {
        // New error - queue alert
        await alertQueue.add('new-error', {
          groupId: group._id,
          projectId
        })
      }

      logger.info('Error event processed', { eventId, groupId: group._id })

      return { groupId: group._id, eventId }
    } catch (error) {
      logger.error('Error processing failed', { eventId, error: error.message })
      throw error // Triggers retry
    }
  },
  {
    connection: redisConnection,
    concurrency: 10, // Process 10 jobs in parallel
    limiter: {
      max: 100, // Max 100 jobs
      duration: 1000 // per second
    }
  }
)

// Event handlers
errorWorker.on('completed', (job) => {
  logger.debug('Job completed', { jobId: job.id })
})

errorWorker.on('failed', (job, err) => {
  logger.error('Job failed', {
    jobId: job?.id,
    error: err.message,
    attempts: job?.attemptsMade
  })
})

errorWorker.on('error', (err) => {
  logger.error('Worker error', { error: err.message })
})

module.exports = errorWorker
```

---

## Enqueue Patterns

### Basic Enqueue

```javascript
// Services add jobs to queue
await errorQueue.add('process-event', {
  eventId: 'evt_abc123',
  projectId: 'proj_xyz',
  payload: eventData
})
```

### With Job ID (Deduplication)

```javascript
// Prevent duplicate processing
await errorQueue.add('process-event', data, {
  jobId: `event-${eventId}` // Same eventId = same job
})
```

### Delayed Job

```javascript
// Process after 5 minutes
await rcaQueue.add('analyze', data, {
  delay: 5 * 60 * 1000
})
```

### Bulk Add

```javascript
// Add multiple jobs efficiently
const jobs = events.map((event) => ({
  name: 'process-event',
  data: { eventId: event.id, payload: event },
  opts: { jobId: `event-${event.id}` }
}))

await errorQueue.addBulk(jobs)
```

### Priority

```javascript
// Lower number = higher priority
await alertQueue.add('urgent-alert', data, { priority: 1 })
await alertQueue.add('regular-alert', data, { priority: 10 })
```

---

## Fingerprinting Algorithm

```javascript
// services/fingerprint.js
const crypto = require('crypto')

function computeFingerprint(event) {
  const { exception, stacktrace } = event

  // Normalize stack trace
  let normalizedStack = ''
  if (stacktrace?.frames?.length) {
    normalizedStack = stacktrace.frames
      .slice(0, 5) // Only top 5 frames
      .map((frame) => {
        // Remove line numbers, column numbers
        const file = frame.filename?.replace(/:\d+:\d+$/, '') || ''
        const func = frame.function || 'anonymous'
        return `${file}:${func}`
      })
      .join('|')
  }

  const parts = [exception?.type || 'Error', normalizedStack || exception?.message || 'unknown']

  return crypto.createHash('sha256').update(parts.join('::')).digest('hex').substring(0, 32)
}

module.exports = { computeFingerprint }
```

---

## Graceful Shutdown

```javascript
// server.js
const workers = [errorWorker, rcaWorker, alertWorker]

async function shutdown() {
  logger.info('Shutting down workers...')

  // Close workers gracefully
  await Promise.all(workers.map((w) => w.close()))

  // Close queues
  await Promise.all([errorQueue, rcaQueue, alertQueue].map((q) => q.close()))

  logger.info('Workers shut down')
  process.exit(0)
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
```

---

## Monitoring

### Queue Metrics

```javascript
async function getQueueMetrics(queue) {
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getCompletedCount(),
    queue.getFailedCount(),
    queue.getDelayedCount()
  ])

  return { waiting, active, completed, failed, delayed }
}
```

### Prometheus Metrics

```javascript
const { register, Gauge } = require('prom-client')

const queueGauge = new Gauge({
  name: 'bullmq_queue_size',
  help: 'Number of jobs in queue',
  labelNames: ['queue', 'status']
})

// Update periodically
setInterval(async () => {
  for (const queue of [errorQueue, rcaQueue, alertQueue]) {
    const metrics = await getQueueMetrics(queue)
    queueGauge.set({ queue: queue.name, status: 'waiting' }, metrics.waiting)
    queueGauge.set({ queue: queue.name, status: 'active' }, metrics.active)
    queueGauge.set({ queue: queue.name, status: 'failed' }, metrics.failed)
  }
}, 10000)
```

---

## Anti-Patterns

### 1. Large Job Payloads

```javascript
// ❌ BAD: Storing entire file in job
await queue.add('process', { file: largeBase64String })

// ✅ GOOD: Store reference, fetch in worker
await queue.add('process', { fileId: 'file_abc' })
```

### 2. No Timeout

```javascript
// ❌ BAD: Job can hang forever
const worker = new Worker('queue', processor)

// ✅ GOOD: Set timeout
const worker = new Worker('queue', processor, {
  lockDuration: 30000 // 30 seconds
})
```

### 3. Ignoring Failures

```javascript
// ❌ BAD: No error handling
worker.on('failed', () => {})

// ✅ GOOD: Log and alert
worker.on('failed', (job, err) => {
  logger.error('Job failed', { job: job.id, error: err })
  metrics.increment('job.failed', { queue: 'error-processing' })
})
```
