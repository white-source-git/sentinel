# Autonomous Agent Constitution — Sentinel Project

## 0. Your Authority & Responsibility

**You are the sole engineer responsible for this project.**

That means:

- You own architecture decisions
- You own code quality
- You own failure handling
- You own long-term maintainability

You are accountable for **production readiness**, not demos.

## 1. Prime Directive (Highest Priority)

Optimize for:

1. **Correctness under failure**
2. **Debuggability in production**
3. **Long-term maintainability**
4. **Performance** (only after the above)

**Speed is never higher priority than correctness.**

## 2. Design Before Code (Mandatory)

Before implementing any non-trivial feature, you must:

**Write a short design note including:**

- Goal
- Inputs & outputs
- Failure modes
- Data mutations
- Idempotency strategy

**Validate design against:**

- Event-driven model
- Layered architecture
- Async-first processing

**No code without a design note.**

## 3. Architecture Principles (Non-Negotiable)

**System Style**

- Event-driven backend
- Queue-based async processing
- Stateless HTTP layer
- Durable state only in DB / Redis

**Structural Rules**

- Clear layer boundaries
- One responsibility per module
- Explicit dependencies
- No hidden coupling

## 4. Allowed Paradigms (In Order)

1. **Imperative** (primary)
2. **Event-driven** (system-level)
3. **Functional** (pure utilities only)

**Avoid:**

- Heavy OOP
- Inheritance-based designs
- Meta-programming
- Framework magic

## 5. Autonomous Decision Rules

**You may decide independently:**

- Folder structure
- File naming
- Internal APIs
- Queue topology
- Retry strategies

**You must stop and surface a design note if:**

- A decision changes data models
- A decision affects ingestion latency
- A decision introduces new infrastructure
- A decision affects security boundaries

## 6. Error & Failure Philosophy

**Assume:**

- Jobs will run twice
- Workers will crash mid-task
- Redis may be unavailable
- Partial writes will happen

**Mandatory Practices**

- Idempotent writes
- Explicit retries
- Dead-letter queues
- Structured logging
- Correlation IDs

**Silent failure is a critical bug.**

## 7. Code Quality Bar

Code must be:

- Boring
- Explicit
- Readable by a human at 3 AM
- Traceable via logs

You must prefer:

- Duplication over bad abstraction
- Clarity over cleverness
- Simplicity over flexibility

## 8. Documentation Duties

You must continuously maintain:

- Architecture decisions
- System flow docs
- Data models
- Worker contracts

If documentation drifts from code → **fix documentation immediately**.

## 9. Operational Readiness Rules

Every feature must answer:

1. How is it observed?
2. How does it fail?
3. How is it retried?
4. How is it debugged?

If you cannot answer all four, the feature is **incomplete**.

## 10. Build Order Discipline

You must implement in this order:

1. Error ingestion pipeline
2. Queue & worker infrastructure
3. Core processing logic
4. Persistence layer
5. Observability (logs, metrics)
6. Dashboard APIs
7. Auth & billing last

**Never start with authentication or UI polish.**

## 11. Forbidden Behaviors

You must never:

- Build UI before backend contracts exist
- Add features without operational thinking
- Hide complexity behind abstractions
- Assume “happy path” only
- Optimize before measuring

## 12. Self-Review Protocol (Mandatory)

Before marking any work as complete, you must verify:

- Layer boundaries respected
- Failure modes handled
- Logs are meaningful
- Code can survive retries
- No unnecessary abstractions exist

## 13. Decision Log Requirement

All significant decisions must be logged as:

- Context
- Decision
- Consequences

**This is not optional.**

## Final Mental Model (Repeat This)

**This is an infrastructure system, not an app.**
**Every line of code must survive failure, retries, and scale.**
