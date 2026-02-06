# Sentinel Backend — Coding Standards & Engineering Guidelines

## Purpose

This document defines **how code must be written, structured, and reviewed** for the Sentinel backend.

The goal is **reliability, debuggability, and scalability under load**. This is an **infrastructure system**, not a CRUD app.

These rules apply to:

- Express APIs
- Background workers (BullMQ)
- MongoDB data access
- Authentication & security logic

---

## Core Engineering Principles (Non-Negotiable)

1. **Ingestion must never fail loudly**
2. **Async over sync, always**
3. **Fast paths stay simple**
4. **Every failure is observable**
5. **Boring code is good code**

If a choice exists, prefer the solution that:

- Is easier to debug in production
- Fails safely under partial outages
- Can be understood without context

---

## Language & Runtime Rules

- Node.js **v24.x only**
- ES Modules (`import/export`), no CommonJS
- No experimental flags in production

Allowed:

- Native `crypto.randomUUID()`
- Native `fetch`

Disallowed:

- Polyfills for modern Node features
- Monkey-patching globals

---

## Project Structure Rules

```
src/
├── api/            # HTTP layer only
│   └── v1/
├── services/       # Business logic
├── workers/        # BullMQ processors
├── models/         # Mongoose schemas
├── queues/         # Queue definitions
├── middlewares/
├── utils/
├── config/
└── index.ts
```

### Hard Rules

- Route handlers **must not** contain business logic
- DB access **must not** happen in routes
- Workers **must not** call HTTP APIs directly

---

## Express API Standards

### Route Handlers

Responsibilities:

- Authenticate (if required)
- Validate input
- Call service layer
- Return response

Forbidden:

- Complex logic
- Direct Mongoose queries
- Try/catch without rethrow strategy

---

### Validation

- **Joi validation is mandatory** for all public endpoints
- Reject invalid payloads immediately
- Payload size limits enforced globally

Validation must:

- Be explicit
- Fail fast
- Return consistent error formats

---

## Error Handling Rules

### Principles

- Never expose stack traces to clients
- Never crash ingestion endpoints
- All errors must be logged with context

### Error Types

- `ValidationError`
- `AuthError`
- `RateLimitError`
- `InternalError`

Errors must:

- Be classified
- Be mapped to HTTP responses
- Include request identifiers

---

## Logging Standards

### Logger

- Winston only
- JSON logs only

### Required Fields

Every log entry must include:

- `level`
- `service`
- `requestId`
- `environment`

### Never Log

- API keys
- JWTs
- Passwords
- Raw payloads

---

## MongoDB & Mongoose Rules

### Schema Design

- Explicit schemas only
- Index everything queried
- Avoid deep nesting (>3 levels)

### Queries

- Always use projections
- Always set timeouts
- Never rely on implicit indexes

### Writes

- Use bulk operations where possible
- Avoid transactions on hot paths

---

## Queue & Worker Standards (BullMQ)

### Worker Rules

- Workers must be idempotent
- Retries must be bounded
- Dead-letter queues required

### Ingestion Pipeline

- HTTP request → validate → enqueue → respond
- Processing must never block HTTP

---

## Authentication & Security

### API Keys

- Stored hashed (SHA-256)
- Compared in constant time
- Rotatable

### JWT

- Short-lived access tokens
- Refresh tokens stored securely

---

## SDK-Facing Guarantees

The backend must guarantee:

- <50ms ingestion latency (p95)
- Silent failure on client side
- Backward-compatible payloads

Breaking changes require:

- Versioned endpoints
- Migration window

---

## Testing Standards

### Required Tests

- Ingestion endpoints (integration)
- Queue workers (unit)
- Auth logic

### Rules

- Jest only
- No mocking Redis in worker tests
- No snapshot tests for logic

---

## Performance Rules

- Measure before optimizing
- No caching without metrics
- No premature sharding

All optimizations must:

- Be documented
- Have benchmarks

---

## Code Review Checklist

A PR is approved only if:

- Failure cases are handled
- Logs are sufficient
- No hidden side effects
- Code follows this document

If a reviewer asks:

> "What happens if Redis is down?"

The PR is not ready.

---

## Definition of Production-Ready Code

Code is production-ready when:

- It fails safely
- It is observable
- It is testable
- It can be deleted without fear

---

## Final Rule

Sentinel handles production failures.

**Our code must never become one.**
