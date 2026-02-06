// Simple ESM verification test
import { computeFingerprint } from './src/services/fingerprint.js'

console.log('Testing ESM fingerprint import...')

const error1 = {
    type: 'TypeError',
    message: 'Cannot read property "id" of undefined',
    stack: 'TypeError: Cannot read property "id" of undefined\n    at getUserProfile (/app/users.js:45:12)'
}

const fp = computeFingerprint(error1)
console.log('Fingerprint result:', fp)
console.log('Fingerprint length:', fp.length)

// Verify same fingerprint for same input
const fp2 = computeFingerprint(error1)
if (fp === fp2) {
    console.log('✅ Fingerprint consistency test PASSED')
} else {
    console.log('❌ Fingerprint consistency test FAILED')
}

// Test different error produces different fingerprint
const error2 = { type: 'ReferenceError', message: 'Different error', stack: 'at other (/app/other.js)' }
const fp3 = computeFingerprint(error2)
if (fp !== fp3) {
    console.log('✅ Different error fingerprint test PASSED')
} else {
    console.log('❌ Different error fingerprint test FAILED')
}

console.log('\n✅ ES Modules migration verification complete!')
