# Design Note: Observability & Metrics (Phase 6)

**Date**: 2026-02-05
**Reference**: Autonomous Agent Constitution, Rule 9 (Operational Readiness)

## 1. Goal

Implement a scrapable metrics endpoint (`/metrics`) to monitor system health, throughput, and latency using **Prometheus** format.
Focus on **RED Method** (Rate, Errors, Duration).

## 2. Tech Stack

- **Library**: `prom-client` (Standard Node.js Prometheus client)
- **Format**: Text-based Prometheus exposition format

## 3. Key Metrics Strategy

### A. API Layer (Express)

- **Metric**: `http_request_duration_seconds` (Histogram)
- **Labels**: `method`, `route`, `status_code`
- **Buckets**: `[0.1, 0.5, 1, 1.5, 2, 5]`
- **Purpose**: Measure ingestion latency and dashboard responsiveness.

### B. Worker Layer (BullMQ)

- **Metric**: `job_processing_duration_seconds` (Histogram)
- **Labels**: `queue_name`, `status` (completed/failed), `worker_id`
- **Purpose**: Measure drift between ingestion and processing.

### C. Business Logic

- **Metric**: `events_ingested_total` (Counter)
- **Labels**: `projectId`, `type`
- **Purpose**: Track volume per project.

## 4. Implementation Plan

1.  **Install**: `npm install prom-client`
2.  **Config**: Create `src/config/metrics.js` (Registry singleton).
3.  **Middleware**: `measureRequestDuration` middleware for Express.
4.  **Worker Hooks**: Wrap worker processors or use event listeners to observe job duration.
    - _Decision_: Use `process` wrapping or start/end events?
    - _Choice_: Use `worker.on('completed')` and `worker.on('failed')`. Note: `job.finishedOn` - `job.processedOn` gives duration.
5.  **Expose**: Add `GET /metrics` endpoint (protected or internal).

## 5. Security & Failure Modes

- **Security**: `/metrics` should ideally be internal-only, but for this stage, we can protect it with Basic Auth or just keep it open if running inside a private VPC container (assuming Docker internal network for now).
- **Failure**: Metrics collection must never block the main thread or crash the app. Wrap in try/catch.

## 6. Observability

- The `/metrics` endpoint itself is the observability.
- Logs should confirm "Metrics initialized".
