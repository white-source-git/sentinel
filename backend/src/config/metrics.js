import client from 'prom-client'

// Create a Registry which registers the metrics
const register = new client.Registry()

// Add a default label which is added to all metrics
register.setDefaultLabels({
    app: 'sentinel-api'
})

// Enable the collection of default metrics
client.collectDefaultMetrics({ register })

// Define custom metrics

// 1. API Latency
export const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.1, 0.5, 1, 1.5, 2, 5],
    registers: [register]
})

// 2. Worker Latency
export const jobDuration = new client.Histogram({
    name: 'job_processing_duration_seconds',
    help: 'Duration of background jobs in seconds',
    labelNames: ['queue_name', 'status'],
    buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
    registers: [register]
})

// 3. Business Logic (Ingestion Volume)
export const eventsIngested = new client.Counter({
    name: 'events_ingested_total',
    help: 'Total number of error events ingested',
    labelNames: ['projectId', 'type'],
    registers: [register]
})

export default register
