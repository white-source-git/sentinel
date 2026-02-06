import mongoose from 'mongoose'

const errorEventSchema = new mongoose.Schema({
    eventId: {
        type: String,
        required: true,
        unique: true
    },
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
        index: true
    },
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ErrorGroup',
        required: true,
        index: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    message: {
        type: String,
        required: true
    },
    stack: {
        type: String,
        required: true
    },
    type: {
        type: String,
        required: true
    },
    environment: {
        type: String,
        default: 'production',
        index: true
    },
    release: {
        type: String,
        index: true
    },
    context: {
        user: {
            id: String,
            email: String,
            ip_address: String
        },
        browser: {
            name: String,
            version: String
        },
        os: {
            name: String,
            version: String
        },
        request: {
            url: String,
            method: String,
            headers: mongoose.Schema.Types.Mixed
        },
        custom: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
})

// Index for group-specific events sorted by time
errorEventSchema.index({ groupId: 1, timestamp: -1 })

// Index for project-specific events sorted by time
errorEventSchema.index({ projectId: 1, timestamp: -1 })

export default mongoose.models.ErrorEvent || mongoose.model('ErrorEvent', errorEventSchema)
