import crypto from 'crypto'
import asyncHandler from './asyncHandler.js'
import { AppError } from '../utils/errors.js'
import Project from '../models/Project.js'

/**
 * Project Authentication Middleware
 * Verifies x-sentinel-key header against stored project API keys.
 */
export const protectProject = asyncHandler(async (req, res, next) => {
    const apiKey = req.headers['x-sentinel-key']

    if (!apiKey) {
        throw new AppError('API Key is missing', 401, 'missing_api_key')
    }

    // Hash the incoming key to compare with stored hash
    const hashedKey = crypto
        .createHash('sha256')
        .update(apiKey)
        .digest('hex')

    const project = await Project.findOne({ apiKey: hashedKey }).select('+apiKey')

    if (!project) {
        throw new AppError('Invalid API Key', 401, 'invalid_api_key')
    }

    req.project = project
    next()
})
