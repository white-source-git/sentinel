import request from 'supertest'
import mongoose from 'mongoose'
import { jest } from '@jest/globals'
import { MongoMemoryServer } from 'mongodb-memory-server'

describe('Full Backend Flow Integration', () => {
    let app, User, Project, Subscription, errorQueue, ErrorService, incrementUsage
    let userToken
    let userId
    let projectId
    let apiKey
    let eventId
    let mongoServer

    beforeAll(async () => {
        // Start In-Memory DB
        mongoServer = await MongoMemoryServer.create()
        const uri = mongoServer.getUri()

        // Connect Mongoose
        await mongoose.connection.close() // Close any existing
        await mongoose.connect(uri)

        // Dynamic Imports to ensure Mocks (from setup.js) are applied FIRST
        app = (await import('../../src/app.js')).default
        User = (await import('../../src/models/User.js')).default
        Project = (await import('../../src/models/Project.js')).default
        Subscription = (await import('../../src/models/Subscription.js')).default
        const queues = await import('../../src/queues/index.js')
        errorQueue = queues.errorQueue
        ErrorService = await import('../../src/services/error.service.js')
        const quota = await import('../../src/middleware/quota.js')
        incrementUsage = quota.incrementUsage
    })

    afterAll(async () => {
        await mongoose.connection.close()
        await mongoServer.stop()
    })

    it('Step 1: User Registration creates User and Subscription', async () => {
        const res = await request(app)
            .post('/api/v1/auth/register')
            .send({
                name: 'Integration User',
                email: 'flow@test.com',
                password: 'password123'
            })

        expect(res.statusCode).toBe(201)
        expect(res.body.token).toBeDefined()
        userToken = res.body.token
        userId = res.body.data.id

        // Verify Subscription
        const sub = await Subscription.findOne({ userId })
        expect(sub).toBeTruthy()
        expect(sub.plan).toBe('free')
        expect(sub.usageLimit).toBe(10000)
    })

    it('Step 2: Create Project (Get API Key)', async () => {
        const res = await request(app)
            .post('/api/v1/projects')
            .set('Authorization', `Bearer ${userToken}`)
            .send({ name: 'Integration Project', platform: 'node' })

        expect(res.statusCode).toBe(201)
        expect(res.body.data.apiKey).toBeDefined()
        apiKey = res.body.data.apiKey
        projectId = res.body.data.id
    })

    it('Step 3: Ingest Event (Quota Check & Queue)', async () => {
        const eventPayload = {
            eventId: 'evt_' + Date.now(),
            message: 'Integration Test Error',
            type: 'TestError',
            stack: 'Error at test.js:1',
            environment: 'production',
            context: {}
        }

        const res = await request(app)
            .post('/api/v1/events')
            .set('x-sentinel-key', apiKey)
            .send({
                events: [eventPayload]
            })

        expect(res.statusCode).toBe(202)
        expect(res.body.data.accepted).toBe(1)
        eventId = res.body.data.eventId
    })

    it('Step 4: Verify Queue & Simulate Worker Processing', async () => {
        // Check if errorQueue.addBulk was called
        // Since setup.js mocked it, and it's global, how do we access the mock?
        // We imported errorQueue from src/queues/index.js (which is mocked).

        expect(errorQueue.addBulk).toHaveBeenCalled()

        // Extract Job Data from the mock call
        const calls = errorQueue.addBulk.mock.calls
        const latestCall = calls[calls.length - 1][0] // First arg is 'jobs' array
        const jobData = latestCall[0].data

        expect(jobData.projectId.toString()).toBe(projectId)
        expect(jobData.ownerId.toString()).toBe(userId)
        expect(jobData.payload.message).toBe('Integration Test Error')

        // SIMULATE WORKER LOGIC
        // We manually call the services to simulate the worker processing
        // 1. Grouping
        const fingerprint = 'hash_' + Date.now()
        const group = await ErrorService.findOrCreateGroup(
            jobData.projectId,
            fingerprint,
            { type: jobData.payload.type, message: jobData.payload.message }
        )

        await ErrorService.createEvent({
            eventId: jobData.eventId,
            projectId: jobData.projectId,
            groupId: group._id,
            ...jobData.payload
        })

        await ErrorService.updateGroupStats(group._id, jobData.payload)

        // 2. Billing Increment
        await incrementUsage(jobData.ownerId, 1)
    })

    it('Step 5: Verify Billing Increment & Dashboard', async () => {
        // Billing
        const sub = await Subscription.findOne({ userId })
        expect(sub.currentUsage).toBe(1)

        // Dashboard
        const res = await request(app)
            .get(`/api/v1/projects/${projectId}/errors`)
            .set('Authorization', `Bearer ${userToken}`)

        expect(res.statusCode).toBe(200)
        expect(res.body.data.errors.length).toBe(1)
        expect(res.body.data.errors[0].type).toBe('TestError')
    })
})
