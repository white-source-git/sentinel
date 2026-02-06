import crypto from 'crypto'

/**
 * Compute a unique fingerprint for an error event to group similar errors.
 * Logic based on exception type and top 5 normalized stack trace frames.
 */
export function computeFingerprint(event) {
    const { type, stack, message } = event

    // Normalize stack trace
    let normalizedStack = ''
    if (stack) {
        // Split into lines, filter for relevant frames (typically skip node internals if possible)
        const frames = stack.split('\n')
            .filter(line => line.includes('/') || line.includes('\\')) // Look for file paths
            .slice(0, 5) // Only top 5 frames
            .map(line => {
                // Remove line numbers and column numbers for better grouping
                // Example: at getUserProfile (/app/users.js:45:12) -> at getUserProfile (/app/users.js)
                return line.replace(/:\d+:\d+/g, '').trim()
            })
            .join('|')

        normalizedStack = frames
    }

    const parts = [
        type || 'Error',
        normalizedStack || message || 'unknown'
    ]

    return crypto
        .createHash('sha256')
        .update(parts.join('::'))
        .digest('hex')
        .substring(0, 32)
}
