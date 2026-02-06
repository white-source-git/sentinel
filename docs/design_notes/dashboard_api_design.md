# Design Note: Dashboard APIs (Phase 4)

**Date**: 2026-02-05
**Reference**: Autonomous Agent Constitution, Rule 2

## 1. Goal

Provide performant, paginated access to error groups and detailed error events for the frontend dashboard. This allows users to monitor application health and investigate specific crash reports.

## 2. API Endpoints

### A. List Error Groups

- **Endpoint**: `GET /api/v1/projects/:projectId/errors`
- **Purpose**: Main feed for the dashboard.
- **Inputs**:
  - `projectId` (Path, Required) - MongoDB ObjectId
  - `status` (Query, Optional) - Filter by `unresolved`, `resolved`, `ignored`
  - `sort` (Query, Optional) - Default `-lastSeen`. Fields: `lastSeen`, `firstSeen`, `count`
  - `page` (Query, Optional) - Default `1`
  - `limit` (Query, Optional) - Default `20`, Max `100`
- **Outputs**:
  ```json
  {
    "success": true,
    "data": [ { "id": "...", "fingerprint": "...", "message": "...", "count": 12, ... } ],
    "pagination": { "total": 120, "page": 1, "limit": 20, "pages": 6 }
  }
  ```

### B. Get Error Group Details

- **Endpoint**: `GET /api/v1/errors/:groupId`
- **Purpose**: Detailed view for RCA and investigation.
- **Inputs**:
  - `groupId` (Path, Required) - MongoDB ObjectId
- **Outputs**:
  ```json
  {
    "success": true,
    "data": {
      "id": "...",
      "fingerprint": "...",
      "stats": { ... },
      "rca": { ... },
      "recentEvents": [ { "id": "...", "stack": "...", "context": { ... } } ]
    }
  }
  ```

## 3. Failure Modes

1. **Invalid Project ID format**: Return `400 Bad Request` (Validation Layer).
2. **Project Not Found**: Return `404 Not Found` (Service Layer).
3. **Database Timeout**: Return `500 Internal Server Error` with `requestId` for tracing.
4. **Unauthorized Access**: Handled by existing Auth Middleware (`401/403`).

## 4. Data Mutations

- **None**. These are strictly read-only endpoints.
- **Note**: Status updates (e.g., marking as resolved) will be a separate design note.

## 5. Idempotency Strategy

- Strictly **idempotent** (GET requests).
- No side effects on server state.

## 6. Layered Architecture Alignment

1. **Route Layer**: `errors.routes.js`
   - Validates inputs (Joi schemas).
   - Calls `ErrorQueryService`.
2. **Service Layer**: `error-query.service.js` (Already exists, needs expansion)
   - Builds MongoDB queries.
   - Handles pagination math.
   - Fetches data from Mongoose.
3. **Data Layer**: `ErrorGroup` and `ErrorEvent` models.

## 7. Performance Considerations

- **Indexing**: `ErrorGroup` model already has user-facing indexes: `{ projectId: 1, status: 1, lastSeen: -1 }`.
- **Projection**: `ErrorQueryService` should use `.lean()` (already implemented).
- **Event Limiting**: Detail view limits `recentEvents` to 10 to prevent payload explosion.

## 8. Observability

- **Logs**:
  - `logger.info` on request start/end (via existing app middleware).
  - `logger.warn` on 4xx errors.
  - `logger.error` on 500s.
- **Metrics**: Standard HTTP duration histograms (Prometheus - future scope).
