import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import crypto from 'crypto'
import errorHandler from './middleware/errorHandler.js'
import { logger } from './config/logger.js'
import routes from './routes/index.js'

const app = express()

// Security Middleware
app.use(helmet())

// Request ID middleware
app.use((req, res, next) => {
  req.id = crypto.randomUUID()
  res.setHeader('X-Request-ID', req.id)
  next()
})

// Standard Middleware
app.use(cors())
app.use(express.json({ limit: '10mb' }))

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now()
  res.on('finish', () => {
    const duration = Date.now() - start
    logger.info('Request', {
      requestId: req.id,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration
    })
  })
  next()
})

// Prometheus Metrics Middleware
import { metricsMiddleware } from './middleware/metrics.js'
import register from './config/metrics.js'
app.use(metricsMiddleware)

// Metrics Endpoint
app.get('/metrics', async (req, res) => {
  res.setHeader('Content-Type', register.contentType)
  res.send(await register.metrics())
})

// API Routes
app.use('/api/v1', routes)

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', requestId: req.id })
})

// Error handling
app.use(errorHandler)

export default app
