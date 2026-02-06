import 'dotenv/config'
import app from './app.js'
import { logger } from './config/logger.js'
import connectDB from './config/database.js'
// Import workers to start them
import './workers/error.worker.js'
import './workers/rca.worker.js'

const PORT = process.env.PORT || 5000

// Connect to Database
connectDB()

const server = app.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`)
})

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Rejection:', err)
  // Close server & exit process
  server.close(() => process.exit(1))
})

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err)
  // Close server & exit process
  server.close(() => process.exit(1))
})
