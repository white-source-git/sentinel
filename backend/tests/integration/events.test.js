const request = require('supertest')

// Mocks must be at the very top
jest.mock('ioredis', () => require('ioredis-mock'))
jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn().mockResolvedValue({ id: 'job' }),
    addBulk: jest.fn().mockResolvedValue([]),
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

const app = require('../../src/app')
const dbHandler = require('../helpers/db')
const { getTestToken, createTestProject } = require('../helpers/auth')
const User = require('../../src/models/User')
const ErrorGroup = require('../../src/models/ErrorGroup')
const ErrorEvent = require('../../src/models/ErrorEvent')

describe('Ingestion API Integration Tests', () => {
  let testUser
  let testProject
  let apiKey

  beforeAll(async () => await dbHandler.connect())
  afterAll(async () => await dbHandler.closeDatabase())

  beforeEach(async () => {
    testUser = await User.create({
      name: 'Test User',
      email: 'test@sentinel.io',
      password: 'Password123!',
      role: 'admin'
    })

    const setup = await createTestProject(testUser)
    testProject = setup.project
    apiKey = setup.rawApiKey
  })

  afterEach(async () => await dbHandler.clearDatabase())

  describe('POST /api/v1/events', () => {
    test('should successfully ingest a valid error event', async () => {
      const payload = {
        events: [
          {
            eventId: 'evt_test_001',
            timestamp: Date.now(),
            message: 'Integration test error',
            stack: 'Error: Integration test\n    at Object.<anonymous> (test.js:1:1)',
            type: 'Error',
            environment: 'test'
          }
        ]
      }

      const response = await request(app)
        .post('/api/v1/events')
        .set('X-Sentinel-Key', apiKey)
        .send(payload)

      expect(response.status).toBe(202)
      expect(response.body.success).toBe(true)
      expect(response.body.accepted).toBe(1)
      expect(response.body.eventIds).toContain('evt_test_001')
    })

    test('should reject request with missing API Key', async () => {
      const response = await request(app).post('/api/v1/events').send({ events: [] })

      expect(response.status).toBe(401)
      expect(response.body.error.code).toBe('missing_api_key')
    })

    test('should reject request with invalid API Key', async () => {
      const response = await request(app)
        .post('/api/v1/events')
        .set('X-Sentinel-Key', 'invalid_key')
        .send({ events: [] })

      expect(response.status).toBe(401)
      expect(response.body.error.code).toBe('invalid_api_key')
    })

    test('should handle batched events', async () => {
      const payload = {
        events: [
          {
            eventId: 'evt_001',
            timestamp: Date.now(),
            message: 'Error 1',
            stack: 'Stack 1',
            type: 'Error'
          },
          {
            eventId: 'evt_002',
            timestamp: Date.now(),
            message: 'Error 2',
            stack: 'Stack 2',
            type: 'Error'
          }
        ]
      }

      const response = await request(app)
        .post('/api/v1/events')
        .set('X-Sentinel-Key', apiKey)
        .send(payload)

      expect(response.status).toBe(202)
      expect(response.body.accepted).toBe(2)
      expect(response.body.eventIds).toHaveLength(2)
    })
  })
})
