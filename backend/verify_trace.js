// Verification test for Context Propagation (Rules 6 & 9)
import { ingestEvent } from './src/controllers/events.controller.js'
import { errorQueue } from './src/queues/index.js'
import { logger } from './src/config/logger.js'

console.log('=== Context Propagation Verification ===\n')

// Mock req, res
const req = {
    body: {
        events: [{ eventId: 'evt_123', type: 'error', message: 'Test crash' }]
    },
    project: { _id: 'proj_abc' },
    id: 'req_trace_xyz' // The Correlation ID
}

const res = {
    status: (code) => ({
        json: (data) => console.log(`   ✅ Response: ${code}`, JSON.stringify(data).substring(0, 50) + '...')
    })
}

// Mock Queue
errorQueue.addBulk = async (jobs) => {
    console.log('   ℹ️  Job added to queue:')
    const job = jobs[0]
    console.log(`       - Job Trace ID: ${job.data.traceId}`)

    if (job.data.traceId === 'req_trace_xyz') {
        console.log('   ✅ Trace ID correctly propagated to BullMQ job data')
    } else {
        console.log('   ❌ Trace ID propagation FAILED')
    }

    // Simulate Worker extracting it
    console.log('\n   ℹ️  Simulating Worker:')
    const workerJob = { data: job.data, id: 'job_bull_999' }
    const childLogger = logger.child({
        traceId: workerJob.data.traceId,
        jobId: workerJob.id
    })

    childLogger.info('Worker processing started (Test Log)')
}

try {
    await ingestEvent(req, res, () => { })
} catch (err) {
    console.log('   ❌ Error:', err.message)
}

console.log('\n=== Context Propagation Verification Complete ===')
