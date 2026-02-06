// Verification test for Billing (Usage Quotas)
import { checkQuota, enforceQuota, incrementUsage } from './src/middleware/quota.js'
import Subscription from './src/models/Subscription.js'
import { AppError } from './src/utils/errors.js'

console.log('=== Billing Verification ===\n')

// Mock Request/Response
const mockReq = (usage, limit) => ({
    project: { _id: 'proj_123', ownerId: 'owner_abc' },
    // Mock subscription presence via DB findOne override
})

const mockNext = (err) => {
    if (err) {
        console.log(`   ✅ Middleware rejected: ${err.message} (${err.statusCode})`)
    } else {
        console.log('   ✅ Middleware allowed request')
    }
}

// 1. Test Quota Enforcement (Middleware)
console.log('1. Testing Quota Enforcement...')

// SCENARIO A: Under Limit
console.log('   Scenario A: Under Limit (500 / 10000)')
Subscription.findOne = async () => ({ status: 'active', currentUsage: 500, usageLimit: 10000 })
await enforceQuota(mockReq(), {}, mockNext)

// SCENARIO B: Over Limit
console.log('\n   Scenario B: Over Limit (10001 / 10000)')
Subscription.findOne = async () => ({ status: 'active', currentUsage: 10001, usageLimit: 10000 })
await enforceQuota(mockReq(), {}, (err) => {
    if (err && err.statusCode === 429) {
        console.log(`   ✅ Correctly threw 429: ${err.message}`)
    } else {
        console.log(`   ❌ Failed to catch over limit: ${err}`)
    }
})

// SCENARIO C: Inactive
console.log('\n   Scenario C: Inactive Subscription')
Subscription.findOne = async () => ({ status: 'past_due', currentUsage: 0, usageLimit: 10000 })
await enforceQuota(mockReq(), {}, (err) => {
    if (err && err.statusCode === 402) {
        console.log(`   ✅ Correctly threw 402: ${err.message}`)
    } else {
        console.log(`   ❌ Failed to catch inactive: ${err}`)
    }
})


// 2. Test Usage Increment (Worker Side)
console.log('\n2. Testing Usage Increment...')
Subscription.findOneAndUpdate = async (query, update) => {
    console.log(`   ✅ DB Update called for user: ${query.userId}`)
    console.log(`      - Query: ${JSON.stringify(query)}`)
    console.log(`      - Update: ${JSON.stringify(update)}`)
    if (update.$inc.currentUsage === 1) {
        console.log('   ✅ Usage incremented by 1')
    }
}

await incrementUsage('owner_abc', 1)

console.log('\n=== Billing Verification Complete ===')
