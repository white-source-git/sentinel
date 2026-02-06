import mongoose from 'mongoose'

/**
 * User Model - Schema definition only
 * 
 * Business logic (password hashing, JWT generation) has been moved to AuthService
 * per Architecture Paradigm: "Models must not contain business logic"
 */

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        trim: true,
        lowercase: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please add a valid email']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [8, 'Password must be at least 8 characters'],
        select: false
    },
    role: {
        type: String,
        enum: ['admin', 'member', 'viewer'],
        default: 'member'
    }
}, {
    timestamps: true
})

// Note: Password hashing is now handled by AuthService.hashPassword()
// Called explicitly before saving, not in a hook

export default mongoose.models.User || mongoose.model('User', userSchema)
