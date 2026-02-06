---
name: sentinel-express-api
description: Expert guidance for Express.js API routes in Sentinel. Use when creating endpoints, controllers, middleware, and request handling.
---

# Sentinel Express API Skill

## Route Organization

### Directory Structure

```
src/
├── routes/
│   ├── index.js          # Route aggregator
│   ├── auth.routes.js    # Authentication routes
│   ├── projects.routes.js
│   ├── errors.routes.js
│   └── events.routes.js  # Ingestion routes
├── controllers/
│   ├── auth.controller.js
│   ├── projects.controller.js
│   └── errors.controller.js
├── services/
│   ├── auth.service.js
│   ├── project.service.js
│   └── error.service.js
└── middleware/
    ├── auth.js
    ├── validate.js
    ├── rateLimit.js
    └── errorHandler.js
```

---

## Route Patterns

### Basic Route Template

```javascript
const express = require('express')
const router = express.Router()
const { asyncHandler } = require('../utils/asyncHandler')
const { validate } = require('../middleware/validate')
const { authenticate, requireApiKey } = require('../middleware/auth')
const Controller = require('../controllers/example.controller')
const { createSchema, updateSchema, querySchema } = require('../schemas/example.schema')

// List with pagination
router.get('/', authenticate, validate(querySchema, 'query'), asyncHandler(Controller.list))

// Get single item
router.get('/:id', authenticate, asyncHandler(Controller.getById))

// Create
router.post('/', authenticate, validate(createSchema), asyncHandler(Controller.create))

// Update
router.patch('/:id', authenticate, validate(updateSchema), asyncHandler(Controller.update))

// Delete
router.delete('/:id', authenticate, asyncHandler(Controller.delete))

module.exports = router
```

### Async Handler Wrapper

```javascript
// utils/asyncHandler.js
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

module.exports = { asyncHandler }
```

---

## Controller Patterns

### Basic Controller Template

```javascript
const Service = require('../services/example.service')
const { NotFoundError } = require('../utils/errors')

class ExampleController {
  // GET /examples
  static async list(req, res) {
    const { projectId } = req.params
    const { page, limit, status, sort } = req.query

    const result = await Service.findAll(projectId, { page, limit, status, sort })

    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination
    })
  }

  // GET /examples/:id
  static async getById(req, res) {
    const { id } = req.params

    const item = await Service.findById(id)
    if (!item) {
      throw new NotFoundError('Resource not found')
    }

    res.json({
      success: true,
      data: item
    })
  }

  // POST /examples
  static async create(req, res) {
    const data = req.body
    const userId = req.user.id

    const item = await Service.create({ ...data, createdBy: userId })

    res.status(201).json({
      success: true,
      data: item
    })
  }

  // PATCH /examples/:id
  static async update(req, res) {
    const { id } = req.params
    const updates = req.body

    const item = await Service.update(id, updates)
    if (!item) {
      throw new NotFoundError('Resource not found')
    }

    res.json({
      success: true,
      data: item
    })
  }

  // DELETE /examples/:id
  static async delete(req, res) {
    const { id } = req.params

    const deleted = await Service.delete(id)
    if (!deleted) {
      throw new NotFoundError('Resource not found')
    }

    res.status(204).send()
  }
}

module.exports = ExampleController
```

---

## Request Validation (Joi)

### Validation Middleware

```javascript
// middleware/validate.js
const Joi = require('joi')
const { ValidationError } = require('../utils/errors')

function validate(schema, property = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true
    })

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message
      }))
      throw new ValidationError('Validation failed', details)
    }

    req[property] = value // Replace with sanitized values
    next()
  }
}

module.exports = { validate }
```

### Schema Examples

```javascript
// schemas/project.schema.js
const Joi = require('joi')

const createProjectSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  slug: Joi.string()
    .pattern(/^[a-z0-9-]+$/)
    .max(50),
  plan: Joi.string().valid('free', 'pro').default('free')
})

const updateProjectSchema = Joi.object({
  name: Joi.string().min(1).max(100),
  alertSettings: Joi.object({
    newError: Joi.object({ enabled: Joi.boolean() }),
    spike: Joi.object({
      enabled: Joi.boolean(),
      threshold: Joi.number().min(1)
    })
  })
}).min(1) // At least one field required

const querySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
  sort: Joi.string().valid('name', '-name', 'createdAt', '-createdAt'),
  status: Joi.string().valid('active', 'inactive')
})

module.exports = { createProjectSchema, updateProjectSchema, querySchema }
```

---

## Response Format

### Standard Success Response

```javascript
{
  "success": true,
  "data": { ... },      // Single object or array
  "pagination": {       // Only for list endpoints
    "total": 156,
    "page": 1,
    "limit": 50,
    "pages": 4,
    "hasMore": true
  },
  "meta": {
    "requestId": "req_abc123"
  }
}
```

### Standard Error Response

```javascript
{
  "success": false,
  "error": {
    "code": "validation_error",
    "message": "Validation failed",
    "details": [
      { "field": "email", "message": "must be a valid email" }
    ],
    "requestId": "req_abc123"
  }
}
```

---

## Ingestion API Pattern

```javascript
// routes/events.routes.js
router.post(
  '/events',
  requireApiKey, // API key auth
  rateLimit({ points: 1000 }), // Rate limiting
  validate(eventsSchema), // Validate payload
  asyncHandler(async (req, res) => {
    const { events } = req.body
    const project = req.project // Set by requireApiKey

    // Quick validation and queue
    const eventIds = []
    for (const event of events) {
      const eventId = generateEventId()
      await enqueueEvent({ ...event, eventId, projectId: project.id })
      eventIds.push(eventId)
    }

    // Return immediately (async processing)
    res.json({
      success: true,
      data: {
        accepted: events.length,
        eventIds
      }
    })
  })
)
```

---

## Anti-Patterns to Avoid

### 1. Business Logic in Routes

```javascript
// ❌ BAD: Logic in route
router.post('/users', async (req, res) => {
  const hashedPassword = await bcrypt.hash(req.body.password, 10)
  const user = await User.create({ ...req.body, password: hashedPassword })
  res.json(user)
})

// ✅ GOOD: Logic in service
router.post('/users', asyncHandler(UserController.create))

// In service
async function createUser(data) {
  const hashedPassword = await bcrypt.hash(data.password, 10)
  return User.create({ ...data, password: hashedPassword })
}
```

### 2. Missing Error Handling

```javascript
// ❌ BAD: Unhandled promise rejection
router.get('/data', async (req, res) => {
  const data = await fetchData() // If this throws, app crashes
  res.json(data)
})

// ✅ GOOD: Use asyncHandler
router.get(
  '/data',
  asyncHandler(async (req, res) => {
    const data = await fetchData()
    res.json(data)
  })
)
```

### 3. Exposing Internal Errors

```javascript
// ❌ BAD: Leaking stack trace
res.status(500).json({ error: err.stack })

// ✅ GOOD: Generic message for 500s
res.status(500).json({
  error: {
    code: 'internal_error',
    message: 'An unexpected error occurred'
  }
})
```
