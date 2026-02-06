import mongoose from 'mongoose'

const projectSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Project name is required'],
        trim: true,
        maxlength: [100, 'Project name cannot exceed 100 characters']
    },
    slug: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true
    },
    apiKey: {
        type: String,
        required: true,
        unique: true,
        select: false // Only show when explicitly requested (hashed)
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    plan: {
        type: String,
        enum: ['free', 'pro', 'enterprise'],
        default: 'free'
    },
    alertSettings: {
        newError: { enabled: { type: Boolean, default: true } },
        spike: {
            enabled: { type: Boolean, default: false },
            threshold: { type: Number, default: 10 }
        }
    }
}, {
    timestamps: true
})

export default mongoose.models.Project || mongoose.model('Project', projectSchema)
