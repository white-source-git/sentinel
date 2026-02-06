import crypto from 'crypto'
import { errorQueue } from '../queues/index.js'
import asyncHandler from '../middleware/asyncHandler.js'
import { logger } from '../config/logger.js'
import { eventsIngested } from '../config/metrics.js'

/**
 * @desc    Ingest error events in batch
 * @route   POST /api/v1/events
 * @access  Private (API Key)
 */
export const ingestEvent = asyncHandler(async (req, res) => {
    const { events } = req.body
    const project = req.project

    // Prepare jobs for bulk adding
    const jobs = events.map(event => ({
        name: 'process-event',
        data: {
            eventId: event.eventId,
            projectId: project._id,
            ownerId: project.ownerId, // Pass ownerId for billing
            payload: event,
            traceId: req.id // Propagate correlation ID to worker
        },
        opts: {
            jobId: `event-${event.eventId}` // Deduplication
        }
    }))

    // Add to background processing queue in bulk
    await errorQueue.addBulk(jobs)

    logger.debug(`Queued ${events.length} events for processing`, {
        projectId: project._id
    })

    // Increment Prometheus counter
    events.forEach(event => {
        // Use a safe default for type if missing
        const type = event.type || 'unknown'
        eventsIngested.labels(project._id.toString(), type).inc()
    })

    // Return 202 Accepted
    res.status(202).json({
        success: true,
        accepted: events.length,
        eventIds: events.map(e => e.eventId),
        receivedAt: Date.now()
    })
})
