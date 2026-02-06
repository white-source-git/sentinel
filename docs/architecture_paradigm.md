# Sentinel Backend — Architecture & Programming Paradigm

## Purpose

This document defines **the programming paradigm and architectural style** to be used across the Sentinel backend.

The goal is to ensure the system is:

- Predictable under load
- Easy to debug in production
- Safe under partial failures
- Scalable without architectural rewrites

This backend is an **infrastructure system**, not a typical CRUD SaaS.

---

## Core Paradigm (Authoritative)

Sentinel uses a **hybrid paradigm** with a clear hierarchy:

1. **Event-Driven Architecture** (primary)
2. **Imperative Control Flow** (execution)
3. **Functional Programming** (local utilities only)
4. **Layered Architecture** (structure)

No single paradigm is used dogmatically. Each is applied where it provides the most leverage.

---

## Event-Driven Architecture (Backbone)

### Why Event-Driven

- Errors are events by nature
- Ingestion must be fast and decoupled
- Processing is asynchronous and failure-prone
- Retries and duplication are expected

### Core Flow

```
Client / SDK
  → HTTP Ingestion API
    → Validation
      → Queue (Redis / BullMQ)
        → Background Workers
```

### Rules

- HTTP APIs **only emit events**, they do not process them
- Workers **consume events**, never HTTP requests
- No synchronous dependency between ingestion and processing

---

## Imperative Programming (Primary Execution Style)

### Why Imperative

- Predictable control flow
- Clear failure paths
- Readable stack traces
- Easier production debugging

### Rules

- Explicit step-by-step logic
- Early returns on failure
- No hidden side effects

### Example

```ts
async function ingestError(payload) {
  validate(payload)
  await enqueueEvent(payload)
}
```

Imperative code is preferred over abstraction-heavy or declarative styles.

---

## Functional Programming (Constrained Usage)

Functional programming is allowed **only for pure logic**.

### Allowed Use Cases

- Data normalization
- Fingerprinting / hashing
- Mapping, filtering, transformations
- Deterministic calculations

### Rules

- No I/O inside functional utilities
- No shared mutable state
- Functions must be deterministic

### Example

```ts
function normalizeStack(stack: string): string[] {
  return stack.split('\n').filter((line) => !line.includes('node_modules'))
}
```

FP is **never used for orchestration or side effects**.

---

## Layered Architecture (Structural Model)

The backend follows a strict layered structure.

### Layers

1. **API Layer**
   - Express routes
   - Validation (Joi)
   - Authentication
   - Request orchestration only

2. **Service Layer**
   - Business rules
   - Decision making
   - No HTTP or framework dependencies

3. **Queue Layer**
   - Event definitions
   - Queue configuration
   - Retry & backoff policies

4. **Worker Layer**
   - Background processing
   - Side effects
   - Idempotent execution

5. **Data Layer**
   - Mongoose models
   - Persistence logic
   - Index definitions

---

## Explicit Boundaries (Hard Rules)

- Routes must not contain business logic
- Services must not access Express objects
- Workers must not call HTTP APIs
- Models must not contain business logic

Violating boundaries is considered a bug.

---

## State Management Philosophy

- HTTP layer is **stateless**
- All durable state lives in MongoDB or Redis
- Workers assume **at-least-once delivery**

Idempotency is mandatory in all write paths.

---

## Failure & Retry Model

Sentinel is built on the assumption that:

- Jobs will fail
- Redis may be unavailable
- Workers may crash mid-execution

### Rules

- All jobs must be retry-safe
- Retries are bounded
- Dead-letter queues are required
- Partial work must not corrupt state

---

## Anti-Patterns (Explicitly Forbidden)

- MVC-style fat controllers
- Deep class hierarchies
- Framework-driven magic
- Synchronous processing on ingestion path
- Business logic inside Mongoose hooks

---

## Guiding Mental Model

Think in terms of:

> **Commands → Events → Effects**

- Commands arrive via HTTP
- Events are enqueued
- Effects happen asynchronously

---

## Decision Record

This paradigm was chosen to optimize for:

- High ingestion throughput
- Operational safety
- Debuggability in production
- Long-term maintainability

Paradigm changes require explicit design discussion and documentation.

---

## Final Rule

If a design choice makes the system:

- Harder to reason about
- Harder to debug
- More fragile under failure

It violates this document.

**Simplicity is a feature.**
