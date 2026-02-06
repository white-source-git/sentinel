import crypto from 'crypto'
import Project from '../models/Project.js'
import slugify from '../utils/slugify.js'

/**
 * ProjectService - Handles project-related business logic
 * 
 * This service extracts business logic from the projects controller
 * to comply with the Architecture Paradigm: "Routes/Controllers must not contain business logic"
 */

/**
 * Generate a slug from a project name
 * @param {string} name - The project name
 * @returns {string} The generated slug
 */
export function generateSlug(name) {
    return slugify(name)
}

/**
 * Generate a new API key pair (raw and hashed)
 * @returns {Object} Object containing raw and hashed API keys
 */
export function generateApiKey() {
    const rawApiKey = `sk_live_${crypto.randomBytes(24).toString('base64url')}`
    const hashedApiKey = crypto.createHash('sha256').update(rawApiKey).digest('hex')
    return { rawApiKey, hashedApiKey }
}

/**
 * Check if a project slug already exists
 * @param {string} slug - The slug to check
 * @returns {Promise<boolean>} True if slug exists
 */
export async function slugExists(slug) {
    const existing = await Project.findOne({ slug })
    return !!existing
}

/**
 * Create a new project with all business logic handled
 * @param {Object} data - Project creation data
 * @param {string} data.name - Project name
 * @param {string} [data.slug] - Optional custom slug
 * @param {string} data.ownerId - Owner user ID
 * @returns {Promise<Object>} Created project with raw API key
 */
export async function createProject({ name, slug, ownerId }) {
    // Generate slug if not provided
    const finalSlug = slug || generateSlug(name)

    // Check for duplicate slug
    if (await slugExists(finalSlug)) {
        const error = new Error('Project with this slug already exists')
        error.statusCode = 400
        throw error
    }

    // Generate API key
    const { rawApiKey, hashedApiKey } = generateApiKey()

    // Create project
    const project = await Project.create({
        name,
        slug: finalSlug,
        apiKey: hashedApiKey,
        ownerId
    })

    // Return project with raw API key (shown only once)
    return {
        project,
        rawApiKey
    }
}

/**
 * Get all projects for a user
 * @param {string} ownerId - The owner user ID
 * @returns {Promise<Array>} Array of projects
 */
export async function getProjectsByOwner(ownerId) {
    return Project.find({ ownerId }).lean()
}

export default {
    generateSlug,
    generateApiKey,
    slugExists,
    createProject,
    getProjectsByOwner
}
