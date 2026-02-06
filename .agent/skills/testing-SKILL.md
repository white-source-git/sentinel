---
name: sentinel-testing
description: Expert guidance for testing in Sentinel. Use when writing unit tests, integration tests, and API tests with Jest and Supertest.
---

# Sentinel Testing Skill

## Test Structure

```
backend/
├── src/
└── tests/
    ├── setup.js           # Global test setup
    ├── fixtures/          # Test data
    │   ├── users.js
    │   ├── projects.js
    │   └── events.js
    ├── unit/              # Unit tests
    │   ├── services/
    │   └── utils/
    ├── integration/       # Integration tests
    │   ├── routes/
    │   └── workers/
    └── helpers/           # Test utilities
        ├── db.js
        └── auth.js
```

---

## Jest Configuration

```javascript
// jest.config.js
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  coverageDirectory: 'coverage',
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  testTimeout: 10000,
  verbose: true
}
```

---

## Test Setup

```javascript
// tests/setup.js
const mongoose = require('mongoose')
const { redisConnection } = require('../src/config/redis')

// Use in-memory MongoDB for tests
beforeAll(async () => {
  const mongoUri = process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/sentinel-test'
  await mongoose.connect(mongoUri)
})

afterAll(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  await redisConnection.quit()
})

// Clear collections between tests
afterEach(async () => {
  const collections = mongoose.connection.collections
  for (const key in collections) {
    await collections[key].deleteMany({})
  }
})
```

---

## Unit Test Patterns

### Testing Services

```javascript
// tests/unit/services/fingerprint.test.js
const { computeFingerprint } = require('../../../src/services/fingerprint')

describe('computeFingerprint', () => {
  it('should generate consistent fingerprint for same error', () => {
    const event = {
      exception: { type: 'TypeError', message: 'Cannot read property x' },
      stacktrace: {
        frames: [
          { filename: 'app.js:10:5', function: 'handleClick' },
          { filename: 'react.js:100:10', function: 'dispatch' }
        ]
      }
    }

    const fp1 = computeFingerprint(event)
    const fp2 = computeFingerprint(event)

    expect(fp1).toBe(fp2)
    expect(fp1).toHaveLength(32)
  })

  it('should generate different fingerprints for different errors', () => {
    const event1 = { exception: { type: 'TypeError' } }
    const event2 = { exception: { type: 'ReferenceError' } }

    expect(computeFingerprint(event1)).not.toBe(computeFingerprint(event2))
  })

  it('should ignore line numbers in stack trace', () => {
    const event1 = {
      stacktrace: { frames: [{ filename: 'app.js:10:5' }] }
    }
    const event2 = {
      stacktrace: { frames: [{ filename: 'app.js:20:10' }] }
    }

    expect(computeFingerprint(event1)).toBe(computeFingerprint(event2))
  })
})
```

### Testing with Mocks

```javascript
// tests/unit/services/error.service.test.js
const ErrorService = require('../../../src/services/error.service')
const ErrorGroup = require('../../../src/models/ErrorGroup')
const ErrorEvent = require('../../../src/models/ErrorEvent')

jest.mock('../../../src/models/ErrorGroup')
jest.mock('../../../src/models/ErrorEvent')

describe('ErrorService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('findOrCreateGroup', () => {
    it('should return existing group if found', async () => {
      const existingGroup = { _id: 'group123', fingerprint: 'fp123' }
      ErrorGroup.findOneAndUpdate.mockResolvedValue(existingGroup)

      const result = await ErrorService.findOrCreateGroup('proj1', 'fp123', {
        type: 'Error',
        message: 'Test'
      })

      expect(result).toEqual(existingGroup)
      expect(ErrorGroup.findOneAndUpdate).toHaveBeenCalledWith(
        { projectId: 'proj1', fingerprint: 'fp123' },
        expect.any(Object),
        { upsert: true, new: true }
      )
    })
  })
})
```

---

## Integration Test Patterns

### API Route Tests

```javascript
// tests/integration/routes/auth.test.js
const request = require('supertest')
const app = require('../../../src/app')
const User = require('../../../src/models/User')
const { createTestUser, getAuthToken } = require('../../helpers/auth')

describe('Auth Routes', () => {
  describe('POST /api/v1/auth/signup', () => {
    it('should create a new user', async () => {
      const res = await request(app).post('/api/v1/auth/signup').send({
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'Test User'
      })

      expect(res.status).toBe(201)
      expect(res.body.success).toBe(true)
      expect(res.body.data.user.email).toBe('test@example.com')
      expect(res.body.data.token).toBeDefined()
      expect(res.body.data.user.password).toBeUndefined() // Not exposed
    })

    it('should reject duplicate email', async () => {
      await createTestUser({ email: 'test@example.com' })

      const res = await request(app).post('/api/v1/auth/signup').send({
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'Another User'
      })

      expect(res.status).toBe(409)
      expect(res.body.error.code).toBe('email_exists')
    })

    it('should validate email format', async () => {
      const res = await request(app).post('/api/v1/auth/signup').send({
        email: 'invalid-email',
        password: 'SecurePass123!',
        name: 'Test'
      })

      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe('validation_error')
    })
  })

  describe('POST /api/v1/auth/login', () => {
    it('should login with valid credentials', async () => {
      await createTestUser({
        email: 'test@example.com',
        password: 'SecurePass123!'
      })

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'test@example.com',
        password: 'SecurePass123!'
      })

      expect(res.status).toBe(200)
      expect(res.body.data.token).toBeDefined()
    })

    it('should reject invalid password', async () => {
      await createTestUser({
        email: 'test@example.com',
        password: 'SecurePass123!'
      })

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'test@example.com',
        password: 'wrongpassword'
      })

      expect(res.status).toBe(401)
    })
  })
})
```

### Protected Route Tests

```javascript
// tests/integration/routes/projects.test.js
const request = require('supertest')
const app = require('../../../src/app')
const { createTestUser, getAuthToken } = require('../../helpers/auth')
const { createTestProject } = require('../../helpers/projects')

describe('Projects Routes', () => {
  let authToken
  let testUser

  beforeEach(async () => {
    testUser = await createTestUser()
    authToken = getAuthToken(testUser)
  })

  describe('GET /api/v1/projects', () => {
    it('should require authentication', async () => {
      const res = await request(app).get('/api/v1/projects')
      expect(res.status).toBe(401)
    })

    it('should return user projects', async () => {
      await createTestProject({ ownerId: testUser._id, name: 'Project 1' })
      await createTestProject({ ownerId: testUser._id, name: 'Project 2' })

      const res = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${authToken}`)

      expect(res.status).toBe(200)
      expect(res.body.data).toHaveLength(2)
    })
  })
})
```

---

## Test Helpers

```javascript
// tests/helpers/auth.js
const jwt = require('jsonwebtoken')
const User = require('../../src/models/User')

async function createTestUser(overrides = {}) {
  const userData = {
    email: `test-${Date.now()}@example.com`,
    password: 'TestPass123!',
    name: 'Test User',
    role: 'member',
    ...overrides
  }

  return User.create(userData)
}

function getAuthToken(user) {
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'test-secret',
    { expiresIn: '1h' }
  )
}

module.exports = { createTestUser, getAuthToken }
```

```javascript
// tests/helpers/projects.js
const crypto = require('crypto')
const Project = require('../../src/models/Project')

async function createTestProject(overrides = {}) {
  const apiKey = `sk_test_${crypto.randomBytes(16).toString('hex')}`

  const projectData = {
    name: `Test Project ${Date.now()}`,
    slug: `test-project-${Date.now()}`,
    apiKey: crypto.createHash('sha256').update(apiKey).digest('hex'),
    plan: 'free',
    ...overrides
  }

  const project = await Project.create(projectData)
  return { ...project.toObject(), rawApiKey: apiKey }
}

module.exports = { createTestProject }
```

---

## Test Fixtures

```javascript
// tests/fixtures/events.js
const validErrorEvent = {
  timestamp: new Date().toISOString(),
  exception: {
    type: 'TypeError',
    message: 'Cannot read property "x" of undefined'
  },
  stacktrace: {
    frames: [
      {
        filename: '/src/components/App.js',
        function: 'handleClick',
        lineno: 42,
        colno: 10
      }
    ]
  },
  environment: 'production',
  release: '1.0.0',
  context: {
    browser: { name: 'Chrome', version: '120' },
    os: { name: 'Windows', version: '10' }
  }
}

module.exports = { validErrorEvent }
```

---

## Running Tests

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# With coverage
npm run test:coverage

# Specific file
npm test -- tests/unit/services/fingerprint.test.js

# Specific describe block
npm test -- --testNamePattern="computeFingerprint"
```

---

## Anti-Patterns

### 1. Test Interdependence

```javascript
// ❌ BAD: Tests depend on each other
it('should create user', async () => {
  user = await createUser() // Shared state
})
it('should get user', async () => {
  await getUser(user.id) // Depends on previous test
})

// ✅ GOOD: Independent tests
it('should get user', async () => {
  const user = await createTestUser() // Own setup
  const result = await getUser(user.id)
  expect(result).toBeDefined()
})
```

### 2. Testing Implementation Details

```javascript
// ❌ BAD: Testing private internals
expect(service._internalCache.size).toBe(5)

// ✅ GOOD: Testing behavior
expect(await service.getCachedValue('key')).toBe('value')
```

### 3. No Cleanup

```javascript
// ❌ BAD: Leaving test data
it('creates user', async () => {
  await User.create({ email: 'test@test.com' })
  // Test data persists!
})

// ✅ GOOD: Cleanup in afterEach (see setup.js)
```
