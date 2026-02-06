import ErrorGroup from '../models/ErrorGroup.js'
import ErrorEvent from '../models/ErrorEvent.js'

/**
 * ErrorQueryService - Handles error query and pagination logic
 * 
 * This service extracts query building from the errors controller
 * to comply with the Architecture Paradigm: "Controllers should only orchestrate"
 */

/**
 * Build query filters for error groups
 * @param {Object} filters - Query filter options
 * @param {string} [filters.projectId] - Filter by project ID
 * @param {string} [filters.status] - Filter by status
 * @returns {Object} MongoDB query object
 */
export function buildErrorQuery(filters) {
    const query = {}
    if (filters.projectId) query.projectId = filters.projectId
    if (filters.status) query.status = filters.status
    return query
}

/**
 * Calculate pagination parameters
 * @param {Object} params - Pagination parameters
 * @param {number} [params.page=1] - Page number
 * @param {number} [params.limit=50] - Items per page
 * @returns {Object} Calculated skip and limit values
 */
export function calculatePagination({ page = 1, limit = 50 }) {
    const parsedPage = parseInt(page, 10)
    const parsedLimit = parseInt(limit, 10)
    return {
        skip: (parsedPage - 1) * parsedLimit,
        limit: parsedLimit,
        page: parsedPage
    }
}

/**
 * Fetch paginated error groups
 * @param {Object} options - Query options
 * @param {Object} options.query - MongoDB query object
 * @param {string} [options.sort='-lastSeen'] - Sort field
 * @param {number} options.skip - Number of documents to skip
 * @param {number} options.limit - Maximum documents to return
 * @returns {Promise<Object>} Object with errors array and total count
 */
export async function fetchErrorGroups({ query, sort = '-lastSeen', skip, limit }) {
    const [errors, total] = await Promise.all([
        ErrorGroup.find(query)
            .sort(sort)
            .skip(skip)
            .limit(limit)
            .lean(),
        ErrorGroup.countDocuments(query)
    ])

    return { errors, total }
}

/**
 * Get error group by ID with recent events
 * @param {string} groupId - Error group ID
 * @param {number} [eventLimit=10] - Max events to fetch
 * @returns {Promise<Object|null>} Error group with events, or null if not found
 */
export async function getErrorGroupWithEvents(groupId, eventLimit = 10) {
    const errorGroup = await ErrorGroup.findById(groupId).lean()

    if (!errorGroup) {
        return null
    }

    const events = await ErrorEvent.find({ groupId: errorGroup._id })
        .sort('-timestamp')
        .limit(eventLimit)
        .lean()

    return {
        ...errorGroup,
        events
    }
}

export default {
    buildErrorQuery,
    calculatePagination,
    fetchErrorGroups,
    getErrorGroupWithEvents
}
