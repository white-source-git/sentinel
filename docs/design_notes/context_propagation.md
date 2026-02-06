p# Design Note: Context Propagation & Hardening (Phase 5)

**Date**: 2026-02-05
**Reference**: Autonomous Agent Constitution, Rule 2 & Rule 6

## 1. Goal

Ensure zero broken traces across the system. Propagate `requestId` (Correlation ID) from the HTTP ingestion layer through to async workers and database records.

## 2. Current State vs Desired State

- **Current**: `app.js` generates `req.id`, logs it for HTTP, but drops it when adding jobs to BullMQ. Workers run with isolated logs.
- **Desired**:
  - `req.id` is added to every BullMQ job payload as `traceId`.
  - Workers extract `traceId` and attach it to `logger.defaultMeta` (or per-log context) for every log entry.
  - Workers persist `traceId` to `ErrorEvent` documents if useful for debugging.

## 3. Changes Required

1.  **Ingestion API** (`events.controller.js`):
    - Capture `req.id`.
    - Pass as `traceId` in `error-processing` queue payload.
2.  **Workers** (`error.worker.js`, `rca.worker.js`):
    - Extract `traceId` from `job.data`.
    - Create a child logger or pass `traceId` to every log call.
3.  **RCA Flow**:
    - Pass `traceId` from Error Worker -> RCA Queue -> RCA Worker.

## 4. Failure Modes

- **Missing ID**: If `traceId` is missing (e.g. manual job injection), generate a new one in the worker to maintain trace continuity.

## 5. Observability impact

- Logs will now be queryable by a single ID across:
  `Ingestion API` -> `Error Worker` -> `RCA Worker` -> `Database`

## 6. Implementation Order

1.  Modify `events.controller.js`.
2.  Modify `error.worker.js`.
3.  Modify `rca.worker.js`.
