import mongoose from 'mongoose'

const subscriptionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    plan: {
        type: String,
        enum: ['free', 'pro', 'enterprise'],
        default: 'free'
    },
    status: {
        type: String,
        enum: ['active', 'past_due', 'canceled'],
        default: 'active'
    },
    currentPeriodEnd: {
        type: Date,
        default: () => new Date(+new Date() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
    },
    usageLimit: {
        type: Number,
        default: 10000 // Free tier default
    },
    currentUsage: {
        type: Number,
        default: 0
    },
    stripeCustomerId: {
        type: String,
        select: false
    }
}, {
    timestamps: true
})

// Index for resetting usage monthly
subscriptionSchema.index({ currentPeriodEnd: 1 })

export default mongoose.model('Subscription', subscriptionSchema)
