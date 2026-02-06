import mongoose from 'mongoose'

const releaseSchema = new mongoose.Schema({
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
        index: true
    },
    version: {
        type: String,
        required: true,
        trim: true
    },
    environment: {
        type: String,
        required: true,
        default: 'production',
        trim: true
    },
    deployedAt: {
        type: Date,
        default: Date.now,
        index: true
    },
    metadata: {
        type: Map,
        of: String
    }
}, {
    timestamps: true
})

// Index for finding the latest release before a certain time
releaseSchema.index({ projectId: 1, environment: 1, deployedAt: -1 })

export default mongoose.models.Release || mongoose.model('Release', releaseSchema)
