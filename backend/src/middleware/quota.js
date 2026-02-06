import Subscription from '../models/Subscription.js'
import { AppError } from '../utils/errors.js'
import { logger } from '../config/logger.js'

/**
 * Check if project owner has quota remaining
 * @param {string} projectId 
 * @returns {Promise<boolean>}
 */
export async function checkQuota(projectId) {
    // 1. Resolve Project -> Owner -> Subscription
    // For MVP, we assume projectId is linked to user. 
    // We actually need to fetch Project first to get ownerId.
    // Optimization: Cache this lookup or store ownerId in Project object in req if already fetched?
    // In events.controller, we fetch project.

    // NOTE: This service function expects the subscription object or ID to be resolved.
    // Let's make it simpler: Pass the Subscription document if possible, or fetch by OwnerId.
}

/**
 * Middleware to enforce usage limits
 * Assumes `req.project` is already populated by `protectProject` middleware.
 */
export const enforceQuota = async (req, res, next) => {
    try {
        const project = req.project
        if (!project) return next() // Should be handled by protectProject

        // Find subscription of the project owner
        const subscription = await Subscription.findOne({ userId: project.ownerId })

        if (!subscription) {
            // No subscription? Fail open or closed?
            // Fail closed for infrastructure protection.
            logger.warn(`No subscription found for project owner`, { projectId: project._id, ownerId: project.ownerId })
            throw new AppError('Subscription not found. Please contact support.', 403)
        }

        // Check Status
        if (subscription.status !== 'active') {
            throw new AppError('Subscription inactive. Please update payment method.', 402)
        }

        // Check Limit
        if (subscription.currentUsage >= subscription.usageLimit) {
            logger.warn(`Quota exceeded for project`, { projectId: project._id, usage: subscription.currentUsage, limit: subscription.usageLimit })
            throw new AppError('Monthly event quota exceeded. Upgrade plan.', 429)
        }

        // Attach subscription to req for potential use in worker? 
        // No, worker should handle increment.
        req.subscription = subscription
        next()
    } catch (err) {
        next(err)
    }
}

/**
 * Increment usage counter (Call from Worker)
 * @param {string} ownerId
 * @param {number} count
 */
export async function incrementUsage(ownerId, count = 1) {
    await Subscription.findOneAndUpdate(
        { userId: ownerId },
        { $inc: { currentUsage: count } }
    )
}
