---
name: sentinel-auth
description: Expert guidance for authentication and authorization in Sentinel. Use when implementing JWT auth, API key validation, password hashing, and access control.
---

# Sentinel Authentication Skill

## Authentication Types

### 1. API Key Authentication (Ingestion API)

- Used by SDKs to send error events
- Header: `X-Sentinel-Key: sk_live_xxx`
- Stored as SHA-256 hash in database

### 2. JWT Authentication (Dashboard API)

- Used by web dashboard users
- Header: `Authorization: Bearer <token>`
- Contains: userId, email, role

---

## API Key Implementation

### Generate API Key

```javascript
const crypto = require('crypto')

function generateApiKey(prefix = 'sk_live') {
  const random = crypto.randomBytes(24).toString('base64url')
  return `${prefix}_${random}`
}

function hashApiKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex')
}

// Usage when creating project
const apiKey = generateApiKey()
const hashedKey = hashApiKey(apiKey)

// Store hashedKey in DB, return apiKey to user ONCE
```

### Validate API Key Middleware

```javascript
// middleware/auth.js
const crypto = require('crypto')
const redis = require('../config/redis')
const Project = require('../models/Project')

async function requireApiKey(req, res, next) {
  try {
    const apiKey = req.headers['x-sentinel-key']

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'missing_api_key',
          message: 'API key is required'
        }
      })
    }

    // Check cache first
    const cacheKey = `apikey:${apiKey}`
    let project = await redis.get(cacheKey)

    if (project) {
      req.project = JSON.parse(project)
      return next()
    }

    // Query database
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex')
    project = await Project.findOne({ apiKey: hashedKey }).select('_id name slug plan').lean()

    if (!project) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'invalid_api_key',
          message: 'Invalid API key'
        }
      })
    }

    // Cache for 5 minutes
    await redis.setex(cacheKey, 300, JSON.stringify(project))

    req.project = project
    next()
  } catch (error) {
    next(error)
  }
}

module.exports = { requireApiKey }
```

---

## JWT Implementation

### Token Generation

```javascript
const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET
const JWT_EXPIRES_IN = '24h'

function generateToken(user) {
  const payload = {
    userId: user._id,
    email: user.email,
    role: user.role
  }

  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET)
}

module.exports = { generateToken, verifyToken }
```

### JWT Auth Middleware

```javascript
const { verifyToken } = require('../utils/jwt')
const User = require('../models/User')

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'missing_token',
          message: 'Authentication token is required'
        }
      })
    }

    const token = authHeader.split(' ')[1]

    let decoded
    try {
      decoded = verifyToken(token)
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: {
            code: 'token_expired',
            message: 'Authentication token has expired'
          }
        })
      }
      return res.status(401).json({
        success: false,
        error: {
          code: 'invalid_token',
          message: 'Invalid authentication token'
        }
      })
    }

    // Optionally verify user still exists
    const user = await User.findById(decoded.userId).select('-password').lean()
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'user_not_found',
          message: 'User no longer exists'
        }
      })
    }

    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

module.exports = { authenticate }
```

---

## Password Hashing

```javascript
const bcrypt = require('bcrypt')

const SALT_ROUNDS = 12

async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS)
}

async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash)
}

// In User model
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()
  this.password = await hashPassword(this.password)
  next()
})

userSchema.methods.comparePassword = function (candidatePassword) {
  return comparePassword(candidatePassword, this.password)
}
```

---

## Authorization (RBAC)

### Role-Based Access Control

```javascript
// Roles: 'admin', 'member', 'viewer'

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'unauthenticated', message: 'Not authenticated' }
      })
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'forbidden', message: 'Insufficient permissions' }
      })
    }

    next()
  }
}

// Usage
router.delete(
  '/projects/:id',
  authenticate,
  authorize('admin'),
  asyncHandler(ProjectController.delete)
)
```

### Project Membership Check

```javascript
async function requireProjectAccess(req, res, next) {
  const { projectId } = req.params
  const userId = req.user.id

  const project = await Project.findOne({
    _id: projectId,
    $or: [{ ownerId: userId }, { teamMembers: userId }]
  })

  if (!project) {
    return res.status(404).json({
      success: false,
      error: { code: 'not_found', message: 'Project not found' }
    })
  }

  req.project = project
  next()
}
```

---

## Security Best Practices

### 1. Use HttpOnly Cookies for Web

```javascript
res.cookie('token', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 24 * 60 * 60 * 1000 // 24 hours
})
```

### 2. Rate Limit Auth Endpoints

```javascript
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts
  message: { error: 'Too many login attempts' }
})

router.post('/login', loginLimiter, asyncHandler(AuthController.login))
```

### 3. Never Log Sensitive Data

```javascript
// ❌ BAD
logger.info('Login attempt', { email, password })

// ✅ GOOD
logger.info('Login attempt', { email })
```

### 4. Validate JWT Secret

```javascript
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters')
}
```
