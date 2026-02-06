# Design Note: Authentication & Billing (Phase 7)

**Date**: 2026-02-05
**Reference**: Autonomous Agent Constitution, Rule 9 & Rule 10

## 1. Goal

Implement secure User Authentication and Infrastructure-level Billing (Usage Quotas).
**Philosophy**: "No free lunch." System must be able to reject ingestion if limits are exceeded.

## 2. Authentication (AuthService)

**Existing**: `AuthService` (Hash/JWT), `User` model.
**Missing**: API Endpoints.
**Plan**:

- `POST /api/v1/auth/register`: Create User, Default 'Free' Subscription.
- `POST /api/v1/auth/login`: Return JWT.
- `GET /api/v1/auth/me`: Context check.

## 3. Billing Architecture (Usage Limits)

We need to enforce limits _before_ processing events to save resources.

### A. Data Models

1.  **Subscription (MongoDB)**
    - `userId` (Ref)
    - `plan` (enum: 'free', 'pro')
    - `stripeCustomerId` (String, nullable)
    - `status` (active, past_due)
    - `currentPeriodEnd` (Date)
    - `usageLimit` (Number: Free=10k, Pro=1M)

2.  **Usage (Redis + MongoDB Sync)**
    - Real-time counting in Redis: `usage:{projectId}:{month}`.
    - Async sync to MongoDB for historical records.
    - _MVP Decision_: Direct MongoDB atomic increments for simplicity (Rule 4: "Boring code"). usage is 1 write per batch, acceptable.

### B. Usage Enforcement Logic

**Middleware**: `checkQuota` (in `events.controller.js` or middleware chain).
**Flow**:

1.  Ingestion Request arrives.
2.  `checkQuota`:
    - Fetch Project -> Owner -> Subscription.
    - Count current usage for this month.
    - If `current > limit`: Return `429 Too Many Requests`.
3.  Proceed to Queue.
4.  Async Worker: Increment Usage Counter (Idempotent).

### C. Stripe Integration (Stubbed for Phase 7)

- We will implement the _internal hooks_ for Stripe but mock the actual API calls to avoid Key dependency.
- `PricingService`: Abstraction for plan limits.

## 4. Failure Modes

- **Auth**: JWT Expiry (Client must refresh).
- **Billing**: "Soft" limits preferred? No, Hard limits for infrastructure protection.
- **Race Conditions**: Parallel ingestion might slightly exceed quota. Acceptable for MVP.

## 5. Implementation Steps

1.  Implement `auth.controller.js` + Routes.
2.  Create `Subscription` model.
3.  Create `UsageService` (Increment/Check).
4.  Add `checkQuota` to `events.routes.js`.
