// Verification test for Dashboard API routing (Mocking Express)
import { getErrors } from './src/controllers/errors.controller.js'
import * as ErrorQueryService from './src/services/error-query.service.js'

console.log('=== Dashboard API Verification ===\n')

// Mock req, res
const mockJson = (data) => console.log('   ✅ Response JSON:', JSON.stringify(data).substring(0, 100) + '...')
const mockStatus = (code) => {
    console.log(`   ✅ Status set to ${code}`)
    return { json: mockJson }
}

const mockRes = { status: mockStatus }

// Test 1: getErrors with path param (Nested Route)
console.log('1. Testing getErrors with params.projectId...')
const req1 = {
    params: { projectId: 'project_123' },
    query: { page: 1 }
}

// Mock service responses
ErrorQueryService.default.buildErrorQuery = (filters) => {
    console.log('   ℹ️  Query built with projectId:', filters.projectId)
    return { projectId: filters.projectId }
}
ErrorQueryService.default.calculatePagination = () => ({ skip: 0, limit: 50, page: 1 })
ErrorQueryService.default.fetchErrorGroups = async () => ({ errors: [], total: 0 })

try {
    await getErrors(req1, mockRes, () => { })
    console.log('   ✅ Controller handled path param successfully')
} catch (err) {
    console.log('   ❌ Controller failed:', err.message)
}

// Test 2: getErrors missing projectId
console.log('\n2. Testing getErrors missing projectId...')
const req2 = { params: {}, query: {} }
try {
    await getErrors(req2, mockRes, () => { })
    console.log('   ❌ Controller SHOULD have thrown error but didn\'t')
} catch (err) {
    if (err.statusCode === 400) {
        console.log('   ✅ Controller correctly threw 400 when projectId missing')
    } else {
        console.log('   ❌ Unexpected error:', err.message)
    }
}

console.log('\n=== Dashboard API Verification Complete ===')
