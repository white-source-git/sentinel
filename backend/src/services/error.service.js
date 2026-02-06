import ErrorGroup from '../models/ErrorGroup.js'
import ErrorEvent from '../models/ErrorEvent.js'
import { alertQueue } from '../queues/index.js'

/**
 * Handle finding or creating a group for a specific fingerprint
 */
export const findOrCreateGroup = async (projectId, fingerprint, data) => {
    return await ErrorGroup.findOneAndUpdate(
        { projectId, fingerprint },
        {
            $setOnInsert: {
                type: data.type,
                message: data.message,
                firstSeen: new Date()
            },
            $set: { lastSeen: new Date() },
            $inc: { count: 1 }
        },
        { upsert: true, new: true }
    )
}

/**
 * Create a new error event document
 */
export const createEvent = async (data) => {
    return await ErrorEvent.create(data)
}

/**
 * Update group statistics and handle potential alerts
 */
export const updateGroupStats = async (groupId, event) => {
    const userId = event.context?.user?.id || event.context?.user?.email

    const update = {
        $set: { lastSeen: new Date() }
    }

    if (userId) {
        update.$addToSet = { affectedUsers: userId }
    }

    const group = await ErrorGroup.findByIdAndUpdate(
        groupId,
        update,
        { new: true }
    )

    if (group && userId) {
        group.affectedUserCount = group.affectedUsers.length
        await group.save()
    }

    return group
}
