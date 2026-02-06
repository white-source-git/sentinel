---
description:
---

# Sentinel Development Rules for Antigravity Agent

## Overview

These rules ensure consistent, error-free development when building the Sentinel error monitoring platform. Follow these guidelines strictly to avoid common mistakes and maintain code quality.

---

## General Development Rules

### Rule 1: Always Read Documentation First

**BEFORE writing any code, read:**

1. The relevant PRD section
2. The System Design Document section
3. The API Documentation (if applicable)
4. The appropriate skill file (backend or frontend)

**Why**: Understanding requirements prevents rework and mistakes.

**Example Workflow**:

```
Task: Implement error ingestion endpoint
1. Read PRD section 5.2 (Error Ingestion API)
2. Read System Design section 3.2 (Ingestion API)
3. Read API Documentation (Ingestion API section)
4. Read sentinel-backend-SKILL.md
5. Write code following all patterns
```

---

### Rule 2: Never Skip Error Handling

**ALWAYS include error handling for:**

- API calls (fetch, axios)
- Database operations
- File operations
- User input
- External service calls
- Worker jobs

**Pattern**:

```javascript
// ✅ REQUIRED
try {
  const result = await riskyOperation()
  return result
} catch (error) {
  logger.error('Operation failed', { error, context })
  throw new AppError('User-friendly message', 500)
}

// ❌ FORBIDDEN
const result = await riskyOperation() // No error handling!
```

---

### Rule 3: Input Validation is Mandatory

**ALL user input MUST be validated BEFORE processing.**

**Backend**:

```javascript
// ✅ REQUIRED - Use Joi validation
const schema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required()
})

const { error, value } = schema.validate(req.body)
if (error) {
  throw new ValidationError(error.details[0].message)
}
```

**Frontend**:

```tsx
// ✅ REQUIRED - Use Zod + React Hook Form
const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
})

const {
  register,
  handleSubmit,
  formState: { errors }
} = useForm({
  resolver: zodResolver(schema)
})
```

**❌ NEVER trust user input without validation**

---

### Rule 4: Type Everything (TypeScript)

**Frontend code MUST use TypeScript with strict types.**

```tsx
// ✅ REQUIRED
interface ErrorCardProps {
  error: ErrorGroup
  onSelect: (id: string) => void
}

export const ErrorCard: FC<ErrorCardProps> = ({ error, onSelect }) => {
  // Implementation
}

// ❌ FORBIDDEN
export const ErrorCard = ({ error, onSelect }) => {
  // No types = bugs waiting to happen
}
```

**No `any` types unless absolutely necessary with justification.**

---

### Rule 5: Test Before Committing

**EVERY feature MUST have tests:**

- **Backend**: Unit tests + integration tests
- **Frontend**: Component tests
- **Minimum coverage**: 80%

**Test Template**:

```javascript
describe('Feature Name', () => {
  test('happy path', async () => {
    // Test success case
  })

  test('error handling', async () => {
    // Test failure case
  })

  test('edge cases', async () => {
    // Test boundary conditions
  })
})
```

**❌ DO NOT commit untested code**

---

## Backend-Specific Rules

### Rule 6: Follow Express.js Structure

**File organization:**

```
src/
├── routes/          # HTTP handlers ONLY
├── services/        # Business logic
├── models/          # Database models
├── middleware/      # Reusable middleware
├── utils/           # Pure functions
└── workers/         # Background jobs
```

**✅ Route handlers delegate to services:**

```javascript
// routes/errors.js
router.get(
  '/errors/:id',
  auth,
  asyncHandler(async (req, res) => {
    const error = await ErrorService.getById(req.params.id)
    res.json({ error })
  })
)

// services/ErrorService.js
class ErrorService {
  static async getById(id) {
    // Business logic here
  }
}
```

**❌ NEVER put business logic in routes**

---

### Rule 7: Use asyncHandler Wrapper

**ALWAYS wrap async route handlers:**

```javascript
// ✅ REQUIRED
router.get(
  '/data',
  asyncHandler(async (req, res) => {
    const data = await fetchData()
    res.json(data)
  })
)

// ❌ FORBIDDEN
router.get('/data', async (req, res) => {
  const data = await fetchData() // Unhandled rejection = crash!
  res.json(data)
})
```

---

### Rule 8: Database Query Optimization

**ALWAYS:**

- Use `.lean()` for read-only queries
- Use `.select()` to limit fields
- Add indexes for frequently queried fields
- Use `.hint()` for complex queries

```javascript
// ✅ REQUIRED
const errors = await ErrorGroup.find({ projectId }).select('type message count').lean().limit(50)

// ❌ FORBIDDEN
const errors = await ErrorGroup.find({ projectId }) // Fetches everything!
```

---

### Rule 9: Rate Limiting Required

**ALL public endpoints MUST have rate limiting:**

```javascript
// ✅ REQUIRED
router.post(
  '/events',
  validateApiKey,
  rateLimit, // MUST BE HERE
  validate(schema),
  asyncHandler(handler)
)

// ❌ FORBIDDEN - No rate limit
router.post('/events', validateApiKey, handler)
```

---

### Rule 10: Structured Logging

**Use structured logging with context:**

```javascript
// ✅ REQUIRED
logger.info('Event processed', {
  eventId: evt.id,
  projectId: evt.projectId,
  duration: 45
})

// ❌ FORBIDDEN
console.log('Event processed') // No context!
```

---

## Frontend-Specific Rules

### Rule 11: Component Structure

**Every component MUST:**

- Be a functional component
- Use TypeScript
- Export its Props interface
- Handle loading/error states
- Have a single responsibility

```tsx
// ✅ REQUIRED
interface ErrorCardProps {
  error: ErrorGroup
  onSelect: (id: string) => void
}

export const ErrorCard: FC<ErrorCardProps> = ({ error, onSelect }) => {
  // Clean, focused implementation
}

// ❌ FORBIDDEN - No types, too complex
export const ErrorCard = ({ error, onSelect, loading, data, ... }) => {
  // 500 lines of mixed concerns
}
```

---

### Rule 12: Use Custom Hooks for Data Fetching

**NEVER fetch data directly in components:**

```tsx
// ✅ REQUIRED
const { errors, loading, error } = useErrors(projectId, filters)

// ❌ FORBIDDEN
const [errors, setErrors] = useState([])
useEffect(() => {
  fetch('/api/errors')
    .then((res) => res.json())
    .then(setErrors)
}, [])
```

---

### Rule 13: Loading & Error States Required

**ALL data fetching MUST handle:**

- Loading state
- Error state
- Empty state
- Success state

```tsx
// ✅ REQUIRED
if (loading) return <LoadingSpinner />
if (error) return <ErrorMessage error={error} />
if (data.length === 0) return <EmptyState />
return <DataDisplay data={data} />

// ❌ FORBIDDEN
return <DataDisplay data={data} /> // What if loading or error?
```

---

### Rule 14: Memoization for Performance

**Use memoization for:**

- Expensive calculations
- Callback functions passed to child components
- Components that render frequently

```tsx
// ✅ REQUIRED
const stats = useMemo(() => calculateStats(errors), [errors])
const handleClick = useCallback((id) => select(id), [])

// ❌ FORBIDDEN
const stats = calculateStats(errors) // Recalculates every render!
```

---

### Rule 15: Unique Keys for Lists

**ALWAYS use unique IDs as keys:**

```tsx
// ✅ REQUIRED
{
  errors.map((error) => <ErrorCard key={error.id} error={error} />)
}

// ❌ FORBIDDEN
{
  errors.map((error, index) => <ErrorCard key={index} error={error} />)
}
```

---

## Security Rules

### Rule 16: Never Expose Secrets

**❌ FORBIDDEN:**

- API keys in code
- Passwords in code
- JWT secrets in code
- Database URLs in code

**✅ REQUIRED:**

```javascript
// Use environment variables
const apiKey = process.env.SENTINEL_API_KEY
const dbUrl = process.env.MONGO_URI
const jwtSecret = process.env.JWT_SECRET
```

---

### Rule 17: Sanitize All Input

**Remove PII and sensitive data:**

```javascript
// ✅ REQUIRED
function sanitizePayload(event) {
  if (event.context?.user) {
    delete event.context.user.email
    delete event.context.user.name
    delete event.context.user.ip
  }

  if (event.context?.request?.headers) {
    delete event.context.request.headers.authorization
    delete event.context.request.headers.cookie
  }

  return event
}

// ❌ FORBIDDEN - Storing PII
await ErrorEvent.create(rawEvent) // May contain email, passwords, etc.
```

---

### Rule 18: Hash Sensitive Data

**ALWAYS hash API keys and passwords:**

```javascript
// ✅ REQUIRED - Store hashed
const bcrypt = require('bcrypt')
const hashedPassword = await bcrypt.hash(password, 10)
await User.create({ email, password: hashedPassword })

// ❌ FORBIDDEN - Plain text
await User.create({ email, password }) // NEVER store plain passwords!
```

---

## Testing Rules

### Rule 19: Test Coverage Minimums

**Required coverage:**

- Critical paths: 100%
- Business logic: 90%
- Overall: 80%

**✅ Test these always:**

- Authentication
- Input validation
- Error handling
- Database operations
- API endpoints

---

### Rule 20: Test Isolation

**Tests MUST be isolated:**

```javascript
// ✅ REQUIRED
beforeEach(async () => {
  await clearDatabase()
  testData = await seedTestData()
})

afterEach(async () => {
  await clearDatabase()
})

// ❌ FORBIDDEN
test('test 1', async () => {
  await createUser() // Affects test 2!
})

test('test 2', async () => {
  const users = await User.find() // Expects clean state!
})
```

---

## Git & Code Review Rules

### Rule 21: Commit Message Convention

**Format**: `type: description`

**Types**:

- `feat`: New feature
- `fix`: Bug fix
- `refactor`: Code refactoring
- `test`: Add tests
- `docs`: Documentation
- `chore`: Maintenance

**Examples**:

```
✅ feat: add error grouping algorithm
✅ fix: resolve rate limiting bug
✅ test: add ingestion API tests
❌ update stuff
❌ changes
```

---

### Rule 22: Pull Request Requirements

**Every PR MUST have:**

- [ ] Descriptive title
- [ ] Summary of changes
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No console.log statements
- [ ] No commented code
- [ ] Passes CI/CD

---

## Performance Rules

### Rule 23: Database Indexes

**ALWAYS add indexes for:**

- Foreign keys
- Frequently queried fields
- Compound queries

```javascript
// ✅ REQUIRED
schema.index({ projectId: 1, fingerprint: 1 }, { unique: true })
schema.index({ projectId: 1, status: 1, lastSeen: -1 })

// ❌ FORBIDDEN - No indexes
// Queries will be slow!
```

---

### Rule 24: Avoid N+1 Queries

**Use joins/aggregation instead of loops:**

```javascript
// ❌ FORBIDDEN - N+1 query
const groups = await ErrorGroup.find({ projectId })
for (const group of groups) {
  const events = await ErrorEvent.find({ groupId: group._id }) // N queries!
}

// ✅ REQUIRED - Single query
const groups = await ErrorGroup.aggregate([
  { $match: { projectId } },
  {
    $lookup: {
      from: 'errorevents',
      localField: '_id',
      foreignField: 'groupId',
      as: 'events'
    }
  }
])
```

---

### Rule 25: Limit Response Size

**ALWAYS paginate large datasets:**

```javascript
// ✅ REQUIRED
const errors = await ErrorGroup.find({ projectId }).limit(50).skip(offset)

// ❌ FORBIDDEN
const errors = await ErrorGroup.find({ projectId }) // Could be thousands!
```

---

## Monitoring & Observability Rules

### Rule 26: Health Checks Required

**Every service MUST have a health endpoint:**

```javascript
// ✅ REQUIRED
app.get('/health', async (req, res) => {
  const checks = {
    api: 'ok',
    database: await checkMongo(),
    redis: await checkRedis()
  }

  const healthy = Object.values(checks).every((v) => v === 'ok')
  res.status(healthy ? 200 : 503).json(checks)
})
```

---

### Rule 27: Request IDs

**ALL requests MUST have unique IDs:**

```javascript
// ✅ REQUIRED
app.use((req, res, next) => {
  req.id = uuid()
  res.setHeader('X-Request-ID', req.id)
  next()
})

// Include in logs
logger.info('Request processed', { requestId: req.id })
```

---

## Code Quality Rules

### Rule 28: No Magic Numbers

**Use named constants:**

```javascript
// ✅ REQUIRED
const MAX_EVENTS_PER_REQUEST = 100
const RATE_LIMIT_WINDOW = 60000 // 1 minute

if (events.length > MAX_EVENTS_PER_REQUEST) {
  throw ne
```
