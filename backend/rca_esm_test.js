// RCA Service ESM verification test
import RCAService from './src/services/rca.service.js'

console.log('Testing RCA Service ESM imports...')

// Test parseStackTrace
const stack = 'TypeError: Cannot read property "id" of undefined\n    at getUserProfile (/app/users.js:45:12)\n    at processRequest (/app/api.js:120:5)'
const result = RCAService.parseStackTrace(stack)
console.log('parseStackTrace result:', result)

if (result.file === '/app/users.js' && result.functionName === 'getUserProfile') {
    console.log('✅ parseStackTrace test PASSED')
} else {
    console.log('❌ parseStackTrace test FAILED')
}

// Test identifyPattern
const pattern1 = RCAService.identifyPattern('Cannot read property "x" of undefined')
console.log('identifyPattern result:', pattern1)
if (pattern1.includes('null or undefined')) {
    console.log('✅ identifyPattern (undefined) test PASSED')
} else {
    console.log('❌ identifyPattern (undefined) test FAILED')
}

const pattern2 = RCAService.identifyPattern('ETIMEDOUT: connection timed out')
if (pattern2.includes('Network') || pattern2.includes('timeout')) {
    console.log('✅ identifyPattern (timeout) test PASSED')
} else {
    console.log('❌ identifyPattern (timeout) test FAILED')
}

// Test calculateConfidence
const confidence = RCAService.calculateConfidence({ file: '/app/test.js', functionName: 'testFn' }, [1, 2, 3, 4, 5, 6], true)
console.log('calculateConfidence result:', confidence)
if (confidence >= 0.9) {
    console.log('✅ calculateConfidence test PASSED')
} else {
    console.log('❌ calculateConfidence test FAILED')
}

console.log('\n✅ RCA Service ESM verification complete!')
