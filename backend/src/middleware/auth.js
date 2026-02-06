import crypto from 'crypto'
import asyncHandler from './asyncHandler.js'
import { AppError } from '../utils/errors.js'
import { verifyJWT } from '../services/auth.service.js'
import User from '../models/User.js'
import Project from '../models/Project.js'

/**
 * Protect routes - JWT Authentication for Dashboard API
 * Uses AuthService for JWT verification
 */
export const protect = asyncHandler(async (req, res, next) => {
    let token

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        token = req.headers.authorization.split(' ')[1]
    }

    if (!token) {
        throw new AppError('Not authorized to access this route', 401)
    }

    try {
        // Verify token using AuthService
        const decoded = verifyJWT(token)

        req.user = await User.findById(decoded.id)

        if (!req.user) {
            throw new AppError('User no longer exists', 401)
        }

        next()
    } catch (err) {
        throw new AppError('Not authorized to access this route', 401)
    }
})

/**
 * Grant access to specific roles
 */
export const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            throw new AppError(
                `User role ${req.user.role} is not authorized to access this route`,
                403
            )
        }
        next()
    }
}

// apiKeyAuth moved to projectAuth.js
