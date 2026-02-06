import { jest } from '@jest/globals'

// Basic mocks to avoid real Redis/BullMQ connections
jest.unstable_mockModule('ioredis', () => {
    const mockRedis = jest.fn().mockImplementation(() => ({
        on: jest.fn(),
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue('OK'),
        quit: jest.fn().mockResolvedValue()
    }))
    return { default: mockRedis }
})

jest.unstable_mockModule('bullmq', () => ({
    Queue: jest.fn().mockImplementation((name) => ({
        add: jest.fn().mockResolvedValue({ id: 'job_id' }),
        addBulk: jest.fn().mockResolvedValue([{ id: 'job_id_1' }]),
        on: jest.fn(),
        close: jest.fn().mockResolvedValue()
    })),
    Worker: jest.fn().mockImplementation(() => ({
        on: jest.fn(),
        close: jest.fn().mockResolvedValue()
    })),
    QueueEvents: jest.fn().mockImplementation(() => ({
        on: jest.fn(),
        close: jest.fn().mockResolvedValue()
    }))
}))

// Environment variables for testing
process.env.JWT_SECRET = 'test_secret_key_123'
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/sentinel_test'
process.env.PORT = 5001
