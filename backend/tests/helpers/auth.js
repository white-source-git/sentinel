const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const User = require('../../src/models/User')
const Project = require('../../src/models/Project')

/**
 * Generate a test JWT for a given user.
 */
const getTestToken = (user) => {
  return jwt.sign(
    { id: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'test_secret',
    { expiresIn: '1h' }
  )
}

/**
 * Create a test project and return the project and raw API key.
 */
const createTestProject = async (user) => {
  const rawApiKey = 'sk_test_' + crypto.randomBytes(24).toString('hex')
  const hashedApiKey = crypto.createHash('sha256').update(rawApiKey).digest('hex')

  const project = await Project.create({
    name: 'Test Project',
    slug: 'test-project-' + Date.now(),
    apiKey: hashedApiKey,
    ownerId: user._id,
    plan: 'free'
  })

  return { project, rawApiKey }
}

module.exports = {
  getTestToken,
  createTestProject
}
