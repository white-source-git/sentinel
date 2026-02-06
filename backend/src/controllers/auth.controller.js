import asyncHandler from '../middleware/asyncHandler.js'
import User from '../models/User.js'
import Subscription from '../models/Subscription.js'
import AuthService from '../services/auth.service.js'
import { AppError } from '../utils/errors.js'
import { logger } from '../config/logger.js'

/**
 * @desc    Register user
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body

    // 1. Check if user exists
    const userExists = await User.findOne({ email })
    if (userExists) {
        throw new AppError('User already exists', 400)
    }

    // 2. Hash password
    const hashedPassword = await AuthService.hashPassword(password)

    // 3. Create user
    const user = await User.create({
        name,
        email,
        password: hashedPassword
    })

    // 4. Create default subscription (Free Tier)
    await Subscription.create({
        userId: user._id,
        plan: 'free',
        usageLimit: 10000
    })

    // 5. Generate Token
    const token = AuthService.generateJWT(user)

    logger.info('New user registered', { userId: user._id })

    res.status(201).json({
        success: true,
        token,
        data: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    })
})

/**
 * @desc    Login user
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
export const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body

    // 1. Check for user (include password)
    const user = await User.findOne({ email }).select('+password')
    if (!user) {
        throw new AppError('Invalid credentials', 401)
    }

    // 2. Check password
    const isMatch = await AuthService.verifyPassword(password, user.password)
    if (!isMatch) {
        throw new AppError('Invalid credentials', 401)
    }

    // 3. Generate Token
    const token = AuthService.generateJWT(user)

    res.status(200).json({
        success: true,
        token,
        data: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    })
})

/**
 * @desc    Get current logged in user
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id)
    const subscription = await Subscription.findOne({ userId: req.user.id })

    res.status(200).json({
        success: true,
        data: user,
        subscription
    })
})
