import { computeFingerprint } from '../../src/services/fingerprint.js'

describe('Fingerprinting Logic unit tests', () => {
    test('should produce the same fingerprint for identical errors', () => {
        const error1 = {
            type: 'TypeError',
            message: 'Cannot read property "id" of undefined',
            stack: 'TypeError: Cannot read property "id" of undefined\n    at getUserProfile (/app/users.js:45:12)\n    at processRequest (/app/api.js:120:5)'
        }
        const error2 = {
            type: 'TypeError',
            message: 'Cannot read property "id" of undefined',
            stack: 'TypeError: Cannot read property "id" of undefined\n    at getUserProfile (/app/users.js:45:12)\n    at processRequest (/app/api.js:120:5)'
        }

        const fp1 = computeFingerprint(error1)
        const fp2 = computeFingerprint(error2)

        expect(fp1).toBe(fp2)
        expect(fp1).toHaveLength(32)
    })

    test('should produce different fingerprints for different error types', () => {
        const error1 = {
            type: 'TypeError',
            message: 'Same message',
            stack: 'at getUserProfile (/app/users.js:45:12)'
        }
        const error2 = {
            type: 'ReferenceError',
            message: 'Same message',
            stack: 'at getUserProfile (/app/users.js:45:12)'
        }

        expect(computeFingerprint(error1)).not.toBe(computeFingerprint(error2))
    })

    test('should produce the same fingerprint regardless of line/column numbers', () => {
        const error1 = {
            type: 'Error',
            stack: 'at functionA (/app/logic.js:10:20)\nat functionB (/app/logic.js:50:5)'
        }
        const error2 = {
            type: 'Error',
            stack: 'at functionA (/app/logic.js:15:30)\nat functionB (/app/logic.js:55:10)'
        }

        expect(computeFingerprint(error1)).toBe(computeFingerprint(error2))
    })

    test('should only consider the top 5 relevant frames', () => {
        const baseStack = 'at f1 (/app/file.js)\nat f2 (/app/file.js)\nat f3 (/app/file.js)\nat f4 (/app/file.js)\nat f5 (/app/file.js)'
        const error1 = {
            type: 'Error',
            stack: baseStack + '\nat f6 (/app/file.js)'
        }
        const error2 = {
            type: 'Error',
            stack: baseStack + '\nat f7 (/app/other.js)'
        }

        expect(computeFingerprint(error1)).toBe(computeFingerprint(error2))
    })

    test('should fallback to message if stack trace is missing', () => {
        const error1 = {
            type: 'Error',
            message: 'Message A'
        }
        const error2 = {
            type: 'Error',
            message: 'Message A'
        }
        const error3 = {
            type: 'Error',
            message: 'Message B'
        }

        expect(computeFingerprint(error1)).toBe(computeFingerprint(error2))
        expect(computeFingerprint(error1)).not.toBe(computeFingerprint(error3))
    })

    test('should handle empty or missing properties gracefully', () => {
        const error = {}
        const fp = computeFingerprint(error)
        expect(fp).toBeDefined()
        expect(typeof fp).toBe('string')
    })

    test('should handle Windows style paths in stack trace for normalization', () => {
        const error1 = {
            type: 'Error',
            stack: 'at functionA (C:\\Users\\amar\\Desktop\\Sentinel\\src\\app.js:10:20)'
        }
        const error2 = {
            type: 'Error',
            stack: 'at functionA (C:\\Users\\amar\\Desktop\\Sentinel\\src\\app.js:15:30)'
        }

        expect(computeFingerprint(error1)).toBe(computeFingerprint(error2))
    })
})
