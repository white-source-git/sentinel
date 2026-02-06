# Sentinel API (Backend)

The Sentinel API is a robust, high-performance error tracking and monitoring backend. It is designed to handle high-volume event ingestion, process error data asynchronously, and provide real-time insights via a dashboard API.

## 🚀 Features

- **High-Throughput Ingestion**: Validates and accepts error events immediately (202 Accepted), offloading processing to background queues.
- **Async Processing Pipeline**: Uses **BullMQ** & **Redis** for reliable job processing (Fingerprinting, Grouping, RCA).
- **Intelligent Grouping**: Automatically groups similar errors based on stack trace fingerprints.
- **Architecture paradigms**: Built with strict separation of concerns (Routes -> Controllers -> Services -> Data Access).
- **Observability**: Full RED Metrics (Requests, Errors, Duration) exposed via `/metrics` (Prometheus).
- **Auth & Billing**: Built-in User Authentication (JWT) and Usage Quota enforcement (Infrastructure protection).
- **Tracing**: End-to-end correlation IDs across API and Workers.

## 🛠️ Tech Stack

- **Runtime**: Node.js v20+ (ES Modules)
- **Framework**: Express.js
- **Database**: MongoDB (Mongoose ORM)
- **Queue/Cache**: Redis
- **Testing**: Jest, Supertest
- **Validation**: Joi
- **Logging**: Winston

## 📦 Installation

1.  **Clone the repository**

    ```bash
    git clone <repo_url>
    cd backend
    ```

2.  **Install Dependencies**

    ```bash
    npm install
    ```

3.  **Environment Setup**
    Create a `.env` file in the root directory:
    ```env
    PORT=5000
    NODE_ENV=development
    MONGODB_URI=mongodb://localhost:27017/sentinel
    REDIS_HOST=127.0.0.1
    REDIS_PORT=6379
    JWT_SECRET=your_super_secure_secret
    JWT_EXPIRE=30d
    ```

## 🏃‍♂️ Running the Application

### Development

Starts the API server with hot-reload (Nodemon).

```bash
npm run dev
```

### Production

```bash
npm start
```

### Workers

Workers run within the same process in this MVP setup, but are architected to be split into separate microservices if needed (by importing `src/workers/index.js` in a separate entry point).

## 🧪 Testing

The codebase maintains high test coverage using Jest.

- **Unit & Integration Tests**:
  ```bash
  npm test
  ```
- **Full Flow Verification**:
  Run the end-to-end lifecycle test (Auth -> Ingest -> Process -> Bill):
  ```bash
  npm test tests/integration/full_flow.test.js
  ```

## 📡 API Documentation

### Auth

- `POST /api/v1/auth/register` - Create account & Free subscription
- `POST /api/v1/auth/login` - Get JWT
- `GET /api/v1/auth/me` - Get User & Subscription context

### Projects (Dashboard)

- `POST /api/v1/projects` - Create Project (Get API Key)
- `GET /api/v1/projects` - List Projects

### Ingestion (SDK)

- `POST /api/v1/events` - Ingest Events (Requires `x-sentinel-key` header)

### Observability

- `GET /metrics` - Prometheus Metrics

## 📂 Project Structure

```
src/
├── config/         # DB, Redis, Logger, Metrics config
├── controllers/    # Request handlers (No business logic)
├── middleware/     # Auth, Validation, Quotas, Error Handling
├── models/         # Mongoose Schemas
├── queues/         # BullMQ definitions
├── routes/         # Express Routes
├── services/       # Business Logic & Data Access
├── utils/          # Helpers (AppError)
├── validations/    # Joi Schemas
├── workers/        # Async Job Processors
└── app.js          # App Entry Point
```
