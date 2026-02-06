import { Queue } from 'bullmq'
import redisConnection from '../config/redis.js'

const defaultJobOptions = {
    attempts: 3,
    backoff: {
        type: 'exponential',
        delay: 1000 // 1s, 2s, 4s
    },
    removeOnComplete: { count: 1000 }, // Keep last 1000 completed
    removeOnFail: { count: 5000 } // Keep last 5000 failed
}

// Queue for initial error processing and fingerprinting
export const errorQueue = new Queue('error-processing', {
    connection: redisConnection,
    defaultJobOptions
})

// Queue for heavy analysis/LLM tasks (lower priority)
export const rcaQueue = new Queue('rca-analysis', {
    connection: redisConnection,
    defaultJobOptions: {
        ...defaultJobOptions,
        attempts: 2,
        timeout: 30000 // 30 second timeout for LLM calls
    }
})

// Queue for alerts (Slack, Email, etc.)
export const alertQueue = new Queue('alerts', {
    connection: redisConnection,
    defaultJobOptions
})
