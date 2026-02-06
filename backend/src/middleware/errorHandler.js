import { logger } from '../config/logger.js'

function errorHandler(err, req, res, _next) {
  logger.error('Error:', {
    message: err.message,
    stack: err.stack,
    requestId: req.id
  })

  if (err.isOperational) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code || 'error',
        message: err.message,
        requestId: req.id
      }
    })
  }

  res.status(500).json({
    error: {
      code: 'internal_error',
      message: 'An unexpected error occurred',
      requestId: req.id
    }
  })
}

export default errorHandler
