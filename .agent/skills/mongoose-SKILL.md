---
name: sentinel-mongoose
description: Expert guidance for MongoDB/Mongoose models in Sentinel. Use when creating or modifying database models, schemas, indexes, and queries.
---

# Sentinel Mongoose Skill

## Schema Design Principles

### 1. Always Use Timestamps

```javascript
const schema = new mongoose.Schema(
  {
    // fields...
  },
  {
    timestamps: true // Adds createdAt, updatedAt automatically
  }
)
```

### 2. Index Strategy

**Always index:**

- Foreign keys (e.g., `projectId`, `groupId`)
- Unique identifiers (e.g., `fingerprint`, `apiKey`, `email`)
- Fields used in sorting (e.g., `lastSeen`, `count`)
- Compound queries (create compound indexes)

```javascript
// ✅ GOOD: Compound index for common query pattern
schema.index({ projectId: 1, status: 1, lastSeen: -1 })

// ✅ GOOD: Unique index
schema.index({ email: 1 }, { unique: true })

// ❌ BAD: Missing index on frequently queried field
// No index on projectId when you always filter by it
```

### 3. Use Lean for Read-Only Queries

```javascript
// ✅ GOOD: Returns plain objects, faster
const errors = await ErrorGroup.find({ projectId }).lean()

// ❌ BAD: Returns Mongoose documents with overhead
const errors = await ErrorGroup.find({ projectId })
```

### 4. Always Select Only Needed Fields

```javascript
// ✅ GOOD: Projection limits data transfer
const user = await User.findById(id).select('name email role')

// ❌ BAD: Fetches entire document
const user = await User.findById(id)
```

---

## Model Templates

### Base Model Pattern

```javascript
const mongoose = require('mongoose')

const exampleSchema = new mongoose.Schema(
  {
    // Required string with max length
    name: {
      type: String,
      required: [true, 'Name is required'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
      trim: true
    },

    // Enum field
    status: {
      type: String,
      enum: ['active', 'inactive', 'pending'],
      default: 'pending',
      index: true
    },

    // Reference to another collection
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true
    },

    // Nested object
    metadata: {
      source: String,
      version: String
    },

    // Array of strings
    tags: [
      {
        type: String,
        trim: true
      }
    ]
  },
  {
    timestamps: true
  }
)

// Indexes
exampleSchema.index({ projectId: 1, status: 1 })

// Virtual fields (not stored in DB)
exampleSchema.virtual('isActive').get(function () {
  return this.status === 'active'
})

// Instance methods
exampleSchema.methods.activate = function () {
  this.status = 'active'
  return this.save()
}

// Static methods
exampleSchema.statics.findByProject = function (projectId, options = {}) {
  return this.find({ projectId })
    .sort(options.sort || { createdAt: -1 })
    .limit(options.limit || 50)
    .lean()
}

// Pre-save hook
exampleSchema.pre('save', function (next) {
  // Modify before save
  next()
})

module.exports = mongoose.model('Example', exampleSchema)
```

---

## Sentinel-Specific Models

### Project Model

```javascript
// Fields: name, slug, apiKey (hashed), ownerId, plan, alertSettings
// Indexes: slug (unique), apiKey (unique), ownerId
```

### User Model

```javascript
// Fields: email, password (hashed), name, role
// Indexes: email (unique)
// Methods: comparePassword, generateToken
```

### ErrorGroup Model

```javascript
// Fields: projectId, fingerprint, type, message, count, status,
//         firstSeen, lastSeen, affectedUsers[], rca{}
// Indexes:
//   - { projectId, fingerprint } (unique)
//   - { projectId, status, lastSeen }
//   - { projectId, count }
```

### ErrorEvent Model

```javascript
// Fields: eventId, projectId, groupId, timestamp, message, stack,
//         type, environment, release, context{}
// Indexes:
//   - { eventId } (unique)
//   - { groupId, timestamp }
//   - { projectId, timestamp }
// TTL: Consider TTL index for automatic cleanup
```

---

## Query Patterns

### Pagination

```javascript
async function paginate(Model, query, options) {
  const { page = 1, limit = 50, sort = '-createdAt' } = options
  const skip = (page - 1) * limit

  const [items, total] = await Promise.all([
    Model.find(query).sort(sort).skip(skip).limit(limit).lean(),
    Model.countDocuments(query)
  ])

  return {
    items,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      hasMore: page * limit < total
    }
  }
}
```

### Atomic Updates

```javascript
// ✅ GOOD: Atomic increment
await ErrorGroup.updateOne(
  { _id: groupId },
  {
    $inc: { count: 1 },
    $set: { lastSeen: new Date() },
    $addToSet: { affectedUsers: userId }
  }
)

// ❌ BAD: Read-modify-write (race condition)
const group = await ErrorGroup.findById(groupId)
group.count++
await group.save()
```

### Aggregation Pipeline

```javascript
// Get stats by environment
const stats = await ErrorEvent.aggregate([
  { $match: { projectId: new mongoose.Types.ObjectId(projectId) } },
  {
    $group: {
      _id: '$environment',
      count: { $sum: 1 },
      uniqueErrors: { $addToSet: '$groupId' }
    }
  },
  {
    $project: {
      environment: '$_id',
      count: 1,
      uniqueErrors: { $size: '$uniqueErrors' }
    }
  }
])
```

---

## Anti-Patterns to Avoid

### 1. N+1 Queries

```javascript
// ❌ BAD: N+1 queries
const groups = await ErrorGroup.find({ projectId })
for (const group of groups) {
  const events = await ErrorEvent.find({ groupId: group._id })
}

// ✅ GOOD: Use aggregation or populate
const groups = await ErrorGroup.aggregate([
  { $match: { projectId } },
  {
    $lookup: {
      from: 'errorevents',
      localField: '_id',
      foreignField: 'groupId',
      as: 'events',
      pipeline: [{ $limit: 5 }]
    }
  }
])
```

### 2. Storing Large Arrays

```javascript
// ❌ BAD: Unbounded array (can exceed 16MB limit)
affectedUsers: [String]  // Could grow to millions

// ✅ GOOD: Store count + sample, or separate collection
affectedUserCount: Number,
sampleUsers: [{ type: String, maxlength: 100 }]  // Limited sample
```

### 3. Missing Error Handling

```javascript
// ❌ BAD: No error handling
const user = await User.findById(id)
return user.name // Crashes if null

// ✅ GOOD: Proper null check
const user = await User.findById(id)
if (!user) throw new NotFoundError('User not found')
return user.name
```
