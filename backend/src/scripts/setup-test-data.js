require('dotenv').config()
const mongoose = require('mongoose')
const User = require('../models/User')
const Project = require('../models/Project')
const crypto = require('crypto')

async function setup() {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB')

    // 1. Create Test User
    const email = 'test@sentinel.io'
    let user = await User.findOne({ email })

    if (!user) {
      user = await User.create({
        name: 'Test Administrator',
        email,
        password: 'Password123!',
        role: 'admin'
      })
      console.log('Test user created')
    } else {
      console.log('Test user already exists')
    }

    // 2. Create Test Project
    const slug = 'test-project'
    let project = await Project.findOne({ slug })

    const rawApiKey = 'sk_test_sentinel_sanity_key_12345'
    const hashedApiKey = crypto.createHash('sha256').update(rawApiKey).digest('hex')

    if (!project) {
      project = await Project.create({
        name: 'Sanity Test Project',
        slug,
        apiKey: hashedApiKey,
        ownerId: user._id
      })
      console.log('Test project created')
    } else {
      project.apiKey = hashedApiKey
      await project.save()
      console.log('Test project updated with fixed key')
    }

    console.log('\n--- SETUP COMPLETE ---')
    console.log(`Project ID: ${project._id}`)
    console.log(`API Key:    ${rawApiKey}`)
    console.log('----------------------\n')

    process.exit(0)
  } catch (err) {
    console.error('Setup failed:', err)
    process.exit(1)
  }
}

setup()
