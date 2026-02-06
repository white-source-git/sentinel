import Redis from 'ioredis'
import { logger } from './logger.js'

let redisConnection

if (process.env.REDIS_URL) {
    logger.info(`Connecting to Redis using URL: ${process.env.REDIS_URL.replace(/:[^:]+@/, ':****@')}`)
    redisConnection = new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false
    })
} else {
    logger.info(`Connecting to Redis using host: ${process.env.REDIS_HOST || '127.0.0.1'}:${process.env.REDIS_PORT || 6379}`)
    redisConnection = new Redis({
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: process.env.REDIS_PORT || 6379,
        maxRetriesPerRequest: null,
        enableReadyCheck: false
    })
}

redisConnection.on('error', (err) => {
    logger.error('Redis connection error:', { message: err.message, stack: err.stack })
})

redisConnection.on('connect', () => {
    logger.info('Redis connected successfully')
})

export default redisConnection
