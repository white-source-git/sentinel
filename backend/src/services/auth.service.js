import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

/**
 * AuthService - Handles authentication-related business logic
 * 
 * This service extracts password hashing and JWT generation from the User model
 * to comply with the Architecture Paradigm: "Models must not contain business logic"
 */

const SALT_ROUNDS = 12

/**
 * Hash a plain text password using bcrypt
 * @param {string} plainPassword - The plain text password to hash
 * @returns {Promise<string>} The hashed password
 */
export async function hashPassword(plainPassword) {
    const salt = await bcrypt.genSalt(SALT_ROUNDS)
    return bcrypt.hash(plainPassword, salt)
}

/**
 * Verify a plain text password against a hashed password
 * @param {string} plainPassword - The plain text password to verify
 * @param {string} hashedPassword - The hashed password to compare against
 * @returns {Promise<boolean>} True if passwords match
 */
export async function verifyPassword(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword)
}

/**
 * Generate a signed JWT token for a user
 * @param {Object} user - The user object containing id, email, role
 * @returns {string} The signed JWT token
 */
export function generateJWT(user) {
    return jwt.sign(
        { id: user._id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '30d' }
    )
}

/**
 * Verify and decode a JWT token
 * @param {string} token - The JWT token to verify
 * @returns {Object} The decoded token payload
 * @throws {Error} If token is invalid or expired
 */
export function verifyJWT(token) {
    return jwt.verify(token, process.env.JWT_SECRET)
}

export default {
    hashPassword,
    verifyPassword,
    generateJWT,
    verifyJWT
}
