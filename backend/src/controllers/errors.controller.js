import asyncHandler from '../middleware/asyncHandler.js'
import { AppError } from '../utils/errors.js'
import * as ErrorQueryService from '../services/error-query.service.js'

/**
 * @desc    Get errors for a project
 * @route   GET /api/v1/projects/:projectId/errors
 * @access  Private
 */
export const getErrors = asyncHandler(async (req, res) => {
    const { status, sort = '-lastSeen', limit = 50, page = 1 } = req.query

    // Priority: Path param (nested route) > Query param (direct route)
    const projectId = req.params.projectId || req.query.projectId

    if (!projectId) {
        throw new AppError('Project ID is required', 400)
    }

    // Build query using service
    const query = ErrorQueryService.buildErrorQuery({ projectId, status })
    const pagination = ErrorQueryService.calculatePagination({ page, limit })

    // Fetch data using service
    const { errors, total } = await ErrorQueryService.fetchErrorGroups({
        query,
        sort,
        skip: pagination.skip,
        limit: pagination.limit
    })

    res.status(200).json({
        success: true,
        data: errors,
        pagination: {
            total,
            page: pagination.page,
            limit: pagination.limit,
            pages: Math.ceil(total / pagination.limit)
        }
    })
})

/**
 * @desc    Get single error group details
 * @route   GET /api/v1/errors/:id
 * @access  Private
 */
export const getError = asyncHandler(async (req, res) => {
    const errorWithEvents = await ErrorQueryService.getErrorGroupWithEvents(req.params.id)

    if (!errorWithEvents) {
        throw new AppError('Error group not found', 404)
    }

    res.status(200).json({
        success: true,
        data: errorWithEvents
    })
})
