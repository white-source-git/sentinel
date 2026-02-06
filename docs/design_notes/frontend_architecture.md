# Design Note: Frontend Architecture (Phase 4)

**Date**: 2026-02-05
**Reference**: Autonomous Agent Constitution, Rule 2 & Rule 11

## 1. Goal

Initialize a robust, failure-tolerant frontend skeleton for the Sentinel Dashboard.
**Primary Objective**: Observability and administration of the Sentinel system.
**Non-Objective**: Flashy UI or marketing pages.

## 2. Tech Stack Selection (Optimization: Correctness & Maintainability)

- **Build Tool**: **Vite** (Fast dev loop, simple build config).
- **Core**: **React 18** (Component model, widely supported).
- **Language**: **TypeScript** (Strict typing = Correctness).
- **Styling**: **Tailwind CSS** (Utility-first, no CSS bundle bloat).
- **State/Async**: **TanStack Query (React Query)** (Built-in retries, caching, deduping - essential for Rule 6 "Error & Failure Philosophy").
- **Routing**: **React Router v6** (Standard).

## 3. Directory Structure (Rule 3: Structural Rules)

```text
frontend/
├── src/
│   ├── api/          # Typed API clients (Axios instance)
│   ├── components/   # Shared UI components (Button, Card, etc.)
│   ├── features/     # Feature-based modules (Rule 3: One responsibility)
│   │   ├── projects/ # Project list, creation
│   │   ├── errors/   # Error stream, details, RCA
│   │   └── auth/     # Login, protection logic
│   ├── hooks/        # Shared hooks (useAuth, etc.)
│   ├── layouts/      # Dashboard vs Auth layouts
│   ├── pages/        # Route entry points
│   └── utils/        # Pure utility functions
```

## 4. Failure Handling Strategy (Rule 6)

1.  **Global Error Boundary**: Catch React render crashes and display a "System Error" fallback.
2.  **API Failure Handling**:
    - **Axios Interceptor**: Centralized handling of 401 (redirect to login) and 5xx (toast notification).
    - **React Query**: Automatic retries (exp backoff) for idempotent GET requests.
3.  **Loading States**: Skeleton loaders (no layout shift) preferred over spinners.

## 5. Implementation Steps (Rule 10 Order)

1.  Initialize Vite + TS project in `frontend/`.
2.  Configure Tailwind CSS.
3.  Setup Axios client with Base URL and Interceptors.
4.  Setup React Router with public/private route guards.
5.  Create basic "shell" layout.

## 6. Security Boundaries

- **JWT Storage**: `localStorage` (for MVP) or `HttpOnly` cookie (preferred, but requires backend change). _Decision: `localStorage` for Phase 4 to match current backend auth implementation._
- **Auth Guard**: `RequireAuth` wrapper component for protected routes.

## 7. Operational Readiness (Rule 9)

- **Observation**: `console.error` for captured boundary errors.
- **Failures**: Visual feedback for all async failures (Toasts).
- **Debugging**: Source maps enabled in dev.
