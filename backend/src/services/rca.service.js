import ErrorGroup from '../models/ErrorGroup.js'
import ErrorEvent from '../models/ErrorEvent.js'
import Release from '../models/Release.js'
import { logger } from '../config/logger.js'

/**
 * Service to handle Root Cause Analysis (RCA) logic.
 */
class RCAService {
    /**
     * Analyze an error group and update it with RCA results.
     * @param {string} groupId 
     */
    static async analyzeErrorGroup(groupId) {
        logger.info('Performing RCA analysis', { groupId })

        const group = await ErrorGroup.findById(groupId)
        if (!group) {
            throw new Error(`ErrorGroup ${groupId} not found for RCA`)
        }

        // 1. Get sample events for analysis (most recent)
        const events = await ErrorEvent.find({ groupId })
            .sort({ timestamp: -1 })
            .limit(10)
            .lean()

        if (events.length === 0) {
            logger.warn('No events found for RCA analysis', { groupId })
            return
        }

        const topEvent = events[0]

        // 2. Parse stack trace
        const analysis = this.parseStackTrace(topEvent.stack)

        // 3. Identify patterns/explanation
        const pattern = this.identifyPattern(topEvent.message, topEvent.type)

        // 4. Correlate with recent release
        const release = await this.correlateRelease(group.projectId, topEvent.environment, topEvent.timestamp || topEvent.createdAt)

        // 5. Calculate confidence
        const confidence = this.calculateConfidence(analysis, events, !!release)

        // 6. Update group with RCA data
        group.rca = {
            suspectedFile: analysis.file,
            suspectedFunction: analysis.functionName,
            explanation: `${pattern}. Occurred in ${analysis.file}${analysis.functionName ? ` in ${analysis.functionName}` : ''}.${release ? ` Possibly related to release ${release.version}.` : ''}`,
            confidence,
            relatedRelease: release ? release._id : null,
            analyzedAt: new Date()
        }

        await group.save()
        logger.info('RCA analysis completed', { groupId, confidence, releaseVersion: release?.version })
    }

    /**
     * Find the most recent release before the error occurred.
     */
    static async correlateRelease(projectId, environment, occurrenceTime) {
        try {
            return await Release.findOne({
                projectId,
                environment: environment || 'production',
                deployedAt: { $lte: new Date(occurrenceTime) }
            }).sort({ deployedAt: -1 })
        } catch (error) {
            logger.error('Failed to correlate release', { error: error.message })
            return null
        }
    }

    /**
     * Extract file and function information from stack trace.
     * @param {string} stack 
     * @returns {object}
     */
    static parseStackTrace(stack) {
        if (!stack) return { file: 'unknown', functionName: '' }

        // Look for the first frame that isn't internal node logic
        const lines = stack.split('\n')
        const frameRegex = /at\s+(?:(.+?)\s+\()?(?:(.+?):(\d+):(\d+)|(.+?))\)?/

        for (const line of lines) {
            if (!line.includes('at ')) continue
            if (line.includes('node:internal') || line.includes('node_modules')) continue

            const match = line.match(frameRegex)
            if (match) {
                return {
                    functionName: match[1] || '',
                    file: match[2] || match[5] || 'unknown',
                    line: match[3],
                    column: match[4]
                }
            }
        }

        return { file: 'unknown', functionName: '' }
    }

    /**
     * Identify common error patterns based on message and type.
     */
    static identifyPattern(message, type) {
        const msg = message.toLowerCase()

        if (msg.includes('undefined') || msg.includes('null')) {
            return 'Possible null or undefined reference'
        }
        if (msg.includes('timeout') || msg.includes('timed out') || msg.includes('timedout') || msg.includes('econn')) {
            return 'Network or connection timeout'
        }
        if (msg.includes('validation') || type === 'ValidationError') {
            return 'Input validation failure'
        }
        if (msg.includes('not found') || msg.includes('404')) {
            return 'Resource not found'
        }

        return `General ${type || 'Error'} pattern identified`
    }

    /**
     * Calculate confidence score based on analysis depth and event consistency.
     */
    static calculateConfidence(analysis, events, hasRelatedRelease) {
        let score = 0.5 // Base score

        if (analysis.file !== 'unknown') score += 0.2
        if (analysis.functionName) score += 0.1
        if (events.length > 5) score += 0.1
        if (hasRelatedRelease) score += 0.1

        return Math.min(score, 1.0)
    }
}

export default RCAService
