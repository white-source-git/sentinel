# Product Requirements Document (PRD)

## Product Name

**Sentinel** (working name)

---

## 1. Problem Statement

Modern web applications fail in complex ways:

- Errors happen across frontend, backend, and async jobs
- Logs are noisy and unstructured
- Debugging takes hours or days
- Existing tools (Sentry, Datadog) are expensive and overkill for small teams

Startups and small engineering teams need a **simple, affordable, and intelligent error monitoring system** that not only captures errors, but helps them understand **why** they happened and **how to fix them**.

---

## 2. Product Vision

Build a **developer-first error monitoring platform** that:

- Captures errors reliably
- Groups them intelligently
- Explains probable root causes
- Shows real impact (users affected, frequency)
- Works out-of-the-box with minimal setup

The product should feel like **"debugging with a senior engineer watching your app"**.

---

## 3. Target Users

### Primary Users

- Startup engineers
- Indie hackers
- Small SaaS teams (2–20 devs)

### Secondary Users

- Tech leads
- Founders with technical background

---

## 4. Goals & Success Metrics

### Business Goals

- Achieve paid customers within 3 months of launch
- Keep pricing accessible for early-stage teams

### Product Metrics

- Error ingestion success rate > 99%
- Time-to-detect error < 1 minute
- Error grouping accuracy > 85%
- Mean Time To Resolution (MTTR) reduced by 30%+

---

## 5. Core Features (MVP)

### 5.1 Error Capture

**Description**:
Capture runtime errors from applications.

**Supported Sources (v1)**:

- Node.js backend (Express / Nest)
- React frontend

**Captured Data**:

- Error message
- Stack trace
- File & line number
- Environment (prod, staging, dev)
- App version / release
- Timestamp

---

### 5.2 Error Ingestion API

**Requirements**:

- High-throughput HTTP endpoint
- Idempotent ingestion
- Rate limited

**Input**:
JSON payload via SDK

**Output**:
Acknowledgement + event ID

---

### 5.3 Error Grouping & Fingerprinting

**Goal**:
Group similar errors into a single issue.

**Grouping Logic**:

- Error type
- Stack trace similarity
- File path + function name

Each group represents a **single bug**.

---

### 5.4 Dashboard (Web App)

**Core Views**:

- Error list (grouped)
- Error detail page
- Trends over time

**Key Data Shown**:

- First seen / last seen
- Occurrence count
- Affected users
- Stack trace
- Environment breakdown

---

### 5.5 Root Cause Analysis (RCA) — v1 (Semi-Automated)

**Description**:
Provide probable causes based on patterns.

**Inputs**:

- Error stack trace
- Recent deploys
- Frequency spike

**Output**:

- Plain English explanation
- Suspected file/function
- Confidence score

This is **assistive**, not authoritative.

---

### 5.6 Alerts & Notifications

**Channels (v1)**:

- Email

**Triggers**:

- New error
- Spike in occurrences
- Regression (error reappears after fix)

---

## 6. Non-Goals (Explicitly Out of Scope for MVP)

- Full log aggregation
- Performance monitoring (APM)
- Mobile SDKs
- Multi-region ingestion

---

## 7. Technical Requirements

### 7.1 Architecture

- Event-driven ingestion pipeline
- Async processing for grouping & RCA
- Horizontally scalable ingestion service

### 7.2 Tech Stack (MVP)

- Frontend: React + TypeScript
- Backend: Node.js + Express
- Database: MongoDB
- Queue: BullMQ + Redis
- Auth: JWT
- Deployment: Docker

---

## 8. Data Model (High-Level)

### Core Entities

- Project
- Release
- ErrorEvent
- ErrorGroup
- Alert

Relationships:

- One Project → Many ErrorGroups
- One ErrorGroup → Many ErrorEvents

---

## 9. User Flow (MVP)

1. User signs up
2. Creates a project
3. Installs SDK
4. App sends errors automatically
5. Errors appear in dashboard
6. User investigates grouped issue
7. Receives alerts on spikes

---

## 10. Security & Privacy

- No PII captured by default
- Payload sanitization
- Encrypted data at rest
- API keys per project

---

## 11. Pricing & Monetization (Initial)

### Free Tier

- 5,000 events / month
- 7-day retention

### Pro Tier

- ₹999 / month
- 100,000 events
- 30-day retention
- Alerts

---

## 12. Future Roadmap (Post-MVP)

- Frontend performance monitoring
- GitHub issue auto-creation
- Slack / Discord alerts
- AI-powered fix suggestions
- Release health score

---

## 13. Risks & Mitigations

| Risk                   | Mitigation                       |
| ---------------------- | -------------------------------- |
| High ingestion load    | Rate limiting + queues           |
| Poor grouping accuracy | Manual merge/split               |
| LLM hallucinations     | Confidence scoring + disclaimers |

---

## 14. Definition of Success (MVP)

The MVP is successful if:

- A developer can integrate in < 10 minutes
- Errors appear in dashboard within 60 seconds
- Users can identify root cause faster than logs alone
- At least 5 teams actively use it weekly

---

## 15. Summary

Sentinel is designed to be:

- Focused (errors only)
- Affordable
- Intelligent but explainable
- Built for real developers, not enterprises

This PRD intentionally prioritizes **clarity, usability, and trust** over feature bloat.
