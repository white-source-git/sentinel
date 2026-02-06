/**
 * Standardized error classes per coding standards.
 * All errors are classified and mapped to HTTP responses.
 */

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'internal_error') {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.isOperational = true
    Error.captureStackTrace(this, this.constructor)
  }
}

export class ValidationError extends AppError {
  constructor(message, details = null) {
    super(message, 400, 'validation_error')
    this.details = details
  }
}

export class AuthError extends AppError {
  constructor(message, code = 'auth_error') {
    super(message, 401, code)
  }
}

export class NotFoundError extends AppError {
  constructor(message) {
    super(message, 404, 'not_found')
  }
}

export class RateLimitError extends AppError {
  constructor(message, retryAfter = 60) {
    super(message, 429, 'rate_limit_exceeded')
    this.retryAfter = retryAfter
  }
}

export class InternalError extends AppError {
  constructor(message = 'An unexpected error occurred') {
    super(message, 500, 'internal_error')
  }
}
