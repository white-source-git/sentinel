import mongoose from 'mongoose'

const errorGroupSchema = new mongoose.Schema({
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
        index: true
    },
    fingerprint: {
        type: String,
        required: true,
        index: true
    },
    type: {
        type: String,
        required: true,
        trim: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    status: {
        type: String,
        enum: ['unresolved', 'resolved', 'ignored'],
        default: 'unresolved',
        index: true
    },
    count: {
        type: Number,
        default: 1,
        index: true
    },
    firstSeen: {
        type: Date,
        default: Date.now,
        index: true
    },
    lastSeen: {
        type: Date,
        default: Date.now,
        index: true
    },
    affectedUsers: [{
        type: String,
        trim: true
    }],
    rca: {
        suspectedFile: String,
        suspectedFunction: String,
        explanation: String,
        confidence: {
            type: Number,
            min: 0,
            max: 1
        },
        relatedRelease: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Release'
        },
        analyzedAt: Date
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
})

// Virtual for affected user count
errorGroupSchema.virtual('affectedUserCount').get(function () {
    return this.affectedUsers ? this.affectedUsers.length : 0
})

// Unique index for deduplication
errorGroupSchema.index({ projectId: 1, fingerprint: 1 }, { unique: true })

// Index for dashboard sorting
errorGroupSchema.index({ projectId: 1, status: 1, lastSeen: -1 })

export default mongoose.models.ErrorGroup || mongoose.model('ErrorGroup', errorGroupSchema)
