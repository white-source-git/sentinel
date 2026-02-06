import RCAService from '../../src/services/rca.service.js'

describe('RCAService.parseStackTrace unit tests', () => {
    test('should extract file and function from a standard stack frame', () => {
        const stack = 'TypeError: Cannot read property "id" of undefined\n    at getUserProfile (/app/users.js:45:12)\n    at processRequest (/app/api.js:120:5)'
        const result = RCAService.parseStackTrace(stack)

        expect(result.file).toBe('/app/users.js')
        expect(result.functionName).toBe('getUserProfile')
        expect(result.line).toBe('45')
    })

    test('should skip node internal frames', () => {
        const stack = 'Error: test\n    at Object.<anonymous> (node:internal/modules/cjs/loader:1089:10)\n    at Object.test (/app/logic.js:10:5)'
        const result = RCAService.parseStackTrace(stack)

        expect(result.file).toBe('/app/logic.js')
        expect(result.functionName).toBe('Object.test')
    })

    test('should handle stack frames without function names', () => {
        const stack = 'Error: test\n    at /app/standalone.js:5:1'
        const result = RCAService.parseStackTrace(stack)

        expect(result.file).toBe('/app/standalone.js')
        expect(result.functionName).toBe('')
    })

    test('should handle Windows style paths', () => {
        const stack = 'Error: test\n    at functionA (C:\\Users\\amar\\Desktop\\Sentinel\\src\\app.js:10:20)'
        const result = RCAService.parseStackTrace(stack)

        expect(result.file).toBe('C:\\Users\\amar\\Desktop\\Sentinel\\src\\app.js')
        expect(result.functionName).toBe('functionA')
    })

    test('should fallback gracefully for empty stacks', () => {
        const result = RCAService.parseStackTrace('')
        expect(result.file).toBe('unknown')
    })
})

describe('RCAService.identifyPattern unit tests', () => {
    test('should identify null/undefined references', () => {
        expect(RCAService.identifyPattern('Cannot read property "x" of undefined'))
            .toContain('null or undefined reference')
    })

    test('should identify network timeouts', () => {
        expect(RCAService.identifyPattern('ETIMEDOUT: connection timed out'))
            .toContain('Network or connection timeout')
    })
})
