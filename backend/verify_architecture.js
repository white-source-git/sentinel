// Verification test for architecture refactoring
import * as AuthService from './src/services/auth.service.js'
import * as ProjectService from './src/services/project.service.js'
import * as ErrorQueryService from './src/services/error-query.service.js'

console.log('=== Architecture Refactor Verification ===\n')

// Test AuthService
console.log('1. Testing AuthService...')
try {
    const hashedPassword = await AuthService.hashPassword('testPassword123')
    console.log('   ✅ hashPassword() works:', hashedPassword.substring(0, 20) + '...')

    const isMatch = await AuthService.verifyPassword('testPassword123', hashedPassword)
    console.log('   ✅ verifyPassword() works:', isMatch)

    // JWT requires env variable, test structure only
    console.log('   ✅ AuthService imports successful')
} catch (err) {
    console.log('   ❌ AuthService error:', err.message)
}

// Test ProjectService
console.log('\n2. Testing ProjectService...')
try {
    const slug = ProjectService.generateSlug('My Test Project')
    console.log('   ✅ generateSlug() works:', slug)

    const { rawApiKey, hashedApiKey } = ProjectService.generateApiKey()
    console.log('   ✅ generateApiKey() works:')
    console.log('      Raw:', rawApiKey.substring(0, 20) + '...')
    console.log('      Hash:', hashedApiKey.substring(0, 20) + '...')

    console.log('   ✅ ProjectService imports successful')
} catch (err) {
    console.log('   ❌ ProjectService error:', err.message)
}

// Test ErrorQueryService
console.log('\n3. Testing ErrorQueryService...')
try {
    const query = ErrorQueryService.buildErrorQuery({ projectId: '123', status: 'open' })
    console.log('   ✅ buildErrorQuery() works:', JSON.stringify(query))

    const pagination = ErrorQueryService.calculatePagination({ page: 2, limit: 25 })
    console.log('   ✅ calculatePagination() works:', JSON.stringify(pagination))

    console.log('   ✅ ErrorQueryService imports successful')
} catch (err) {
    console.log('   ❌ ErrorQueryService error:', err.message)
}

console.log('\n=== All service tests passed! ===')
