const axios = require('axios')
const crypto = require('crypto')

async function testIngestion() {
  const API_BASE = 'http://localhost:5000/api/v1'
  const ADMIN_EMAIL = 'admin@sentinel.io'
  const ADMIN_PASS = 'Password123!'

  console.log('🚀 Starting Ingestion Sanity Test...')

  try {
    // 1. In the real app we'd sign up/login, but for now let's just try to create a project if we had auth
    // Since we don't have a user yet, we need to bypass auth or create one directly in DB
    // I will use a direct MongoDB insertion for the test project so we can test ingestion
    console.log('📝 Manual setup required: Please ensure a project exists with a known API Key.')
    console.log('Sending sample event...')

    const sampleEvent = {
      events: [
        {
          eventId: `evt_${crypto.randomBytes(8).toString('hex')}`,
          timestamp: Date.now(),
          message: 'Test error message from sanity script',
          stack:
            'Error: Test error\n    at test (/scripts/test.js:10:5)\n    at Object.<anonymous> (/scripts/test.js:15:1)',
          type: 'Error',
          environment: 'development',
          context: {
            user: { id: 'user_999' }
          }
        }
      ]
    }

    // THIS WILL FAIL unless we have a valid API Key.
    // I should probably create a test script that sets up the DB state first.
  } catch (err) {
    console.error('❌ Test failed:', err.message)
  }
}

// Instead of a script that depends on auth, I'll use a shell script to hit the API with a known key after setup
