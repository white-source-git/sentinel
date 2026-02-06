import { Worker } from 'bullmq'
import redisConnection from '../config/redis.js'
import { logger } from '../config/logger.js'
import { jobDuration } from '../config/metrics.js'
import RCAService from '../services/rca.service.js'

/**
 * Worker to process RCA analysis jobs.
 */
const rcaWorker = new Worker(
    'rca-analysis',
    async (job) => {
        const { groupId, traceId } = job.data

        // Child logger with correlation ID
        const jobLogger = logger.child({ traceId, groupId, jobId: job.id })

        jobLogger.info('Starting RCA job')

        try {
            await RCAService.analyzeErrorGroup(groupId)
            return { success: true, groupId }
        } catch (error) {
            jobLogger.error('RCA job failed', {
                error: error.message,
                stack: error.stack
            })
            throw error
        }
    },
    {
        connection: redisConnection,
        concurrency: 2, // Analysis can be heavy, limit concurrency
        limiter: {
            max: 10,
            duration: 1000
        }
    }
)

rcaWorker.on('completed', (job) => {
    logger.debug(`RCA Job ${job.id} completed`)

    if (job.processedOn && job.finishedOn) {
        const duration = (job.finishedOn - job.processedOn) / 1000
        jobDuration.labels('rca-analysis', 'completed').observe(duration)
    }
})

rcaWorker.on('failed', (job, err) => {
    logger.error(`RCA Job ${job?.id} failed: ${err.message}`)

    if (job && job.processedOn && job.finishedOn) {
        const duration = (job.finishedOn - job.processedOn) / 1000
        jobDuration.labels('rca-analysis', 'failed').observe(duration)
    }
})

logger.info('RCA worker initialized')

export default rcaWorker
