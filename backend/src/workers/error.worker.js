import { Worker } from 'bullmq'
import redisConnection from '../config/redis.js'
import { logger } from '../config/logger.js'
import { jobDuration } from '../config/metrics.js'
import * as ErrorService from '../services/error.service.js'
import { incrementUsage } from '../middleware/quota.js'
import { computeFingerprint } from '../services/fingerprint.js'
import { alertQueue, rcaQueue } from '../queues/index.js'

/**
 * Worker to process error events from the 'error-processing' queue.
 */
const errorWorker = new Worker(
    'error-processing',
    async (job) => {
        const { eventId, projectId, payload, traceId } = job.data

        // Child logger with correlation ID
        const jobLogger = logger.child({ traceId, eventId, projectId })

        jobLogger.info('Processing error event')

        try {
            // 1. Compute fingerprint for grouping
            const fingerprint = computeFingerprint(payload)

            // 2. Find or create error group
            const group = await ErrorService.findOrCreateGroup(projectId, fingerprint, {
                type: payload.type,
                message: payload.message
            })

            // 3. Create individual error event
            const event = await ErrorService.createEvent({
                eventId,
                projectId,
                groupId: group._id,
                ...payload
            })

            // 4. Update group stats (lastSeen, count, affectedUsers)
            const updatedGroup = await ErrorService.updateGroupStats(group._id, event)

            // 5. If this is the first occurrence of this error, trigger alert
            if (updatedGroup && updatedGroup.count === 1) {
                await alertQueue.add('new-error-alert', {
                    groupId: updatedGroup._id,
                    projectId
                })

                // Trigger RCA analysis for new group
                await rcaQueue.add('analyze-rca', {
                    groupId: updatedGroup._id,
                    traceId // Propagate traceId to next worker
                })
            }

            // 6. Increment Usage Quota (Async)
            // We need ownerId. For now, fetch project or assume it's passed?
            // Optimization: Pass ownerId in job payload from Controller? 
            // In events.controller, 'project' is available. Let's Pass 'ownerId' in job.data.
            if (job.data.ownerId) {
                await incrementUsage(job.data.ownerId, 1)
            }

            jobLogger.info('Error event processed successfully', {
                groupId: group._id,
                new: updatedGroup.count === 1
            })

            return { groupId: group._id, eventId }

        } catch (error) {
            jobLogger.error('Error processing failed', {
                error: error.message,
                stack: error.stack
            })
            throw error // Ensure job is retried by BullMQ
        }
    },
    {
        connection: redisConnection,
        concurrency: 5, // Process up to 5 events in parallel per worker instance
        limiter: {
            max: 100,
            duration: 1000
        }
    }
)

// Event listeners for monitoring
errorWorker.on('completed', (job) => {
    logger.debug(`Job ${job.id} completed successfully`)

    // Track duration
    if (job.processedOn && job.finishedOn) {
        const duration = (job.finishedOn - job.processedOn) / 1000
        jobDuration.labels('error-processing', 'completed').observe(duration)
    }
})

errorWorker.on('failed', (job, err) => {
    logger.error(`Job ${job?.id} failed: ${err.message}`, {
        attemptsMade: job?.attemptsMade
    })

    // Track duration for failed jobs too
    if (job && job.processedOn && job.finishedOn) {
        const duration = (job.finishedOn - job.processedOn) / 1000
        jobDuration.labels('error-processing', 'failed').observe(duration)
    }
})

errorWorker.on('error', (err) => {
    logger.error('Fatal worker error', { error: err.message })
})

logger.info('Error worker initialized')

export default errorWorker
