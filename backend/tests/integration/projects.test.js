const request = require('supertest')
const app = require('../../src/app')
const dbHandler = require('../helpers/db')
const { getTestToken } = require('../helpers/auth')
const User = require('../../src/models/User')
const Project = require('../../src/models/Project')

describe('Projects API Integration Tests', () => {
  let testUser
  let token

  beforeAll(async () => await dbHandler.connect())
  afterAll(async () => await dbHandler.closeDatabase())

  beforeEach(async () => {
    testUser = await User.create({
      name: 'Project Owner',
      email: 'owner@sentinel.io',
      password: 'Password123!',
      role: 'member'
    })
    token = getTestToken(testUser)
  })

  afterEach(async () => await dbHandler.clearDatabase())

  describe('POST /api/v1/projects', () => {
    test('should create a new project successfully', async () => {
      const payload = {
        name: 'My New Project'
      }

      const response = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)

      expect(response.status).toBe(201)
      expect(response.body.success).toBe(true)
      expect(response.body.data.name).toBe('My New Project')
      expect(response.body.data.slug).toBe('my-new-project')
      expect(response.body.data.apiKey).toBeDefined()
    })

    test('should reject creation without a name', async () => {
      const response = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({})

      expect(response.status).toBe(400)
    })
  })

  describe('GET /api/v1/projects', () => {
    test('should list user projects', async () => {
      await Project.create({
        name: 'Project 1',
        slug: 'project-1',
        apiKey: 'key1',
        ownerId: testUser._id
      })

      const response = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${token}`)

      expect(response.status).toBe(200)
      expect(response.body.success).toBe(true)
      expect(response.body.data).toHaveLength(1)
      expect(response.body.data[0].name).toBe('Project 1')
    })
  })
})
