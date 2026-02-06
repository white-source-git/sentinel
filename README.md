# Sentinel - Error Monitoring & Root Cause Analysis Platform

A developer-first error monitoring platform that captures, groups, and analyzes application errors with intelligent root cause analysis.

## Monorepo Structure

```
sentinel/
├── backend/      # Node.js + Express API
├── frontend/     # React + TypeScript Dashboard
├── packages/     # Shared packages (SDKs, utilities)
└── docs/         # Documentation
```

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- MongoDB
- Redis

### Installation

```bash
npm install
```

### Development

```bash
# Start backend
npm run dev:backend

# Start frontend
npm run dev:frontend
```

### Linting & Formatting

```bash
# Lint all files
npm run lint

# Fix lint errors
npm run lint:fix

# Format all files
npm run format
```

## License

MIT
