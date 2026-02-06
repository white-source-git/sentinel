// Verification test for Observability (RED Metrics)
import register, { httpRequestDuration, jobDuration, eventsIngested } from './src/config/metrics.js'

console.log('=== Observability Verification ===\n')

// 1. Simulate API Request
console.log('1. Simulating API Request Latency...')
httpRequestDuration.labels('GET', '/api/v1/projects', '200').observe(0.15)
httpRequestDuration.labels('POST', '/api/v1/events', '202').observe(0.05)
console.log('   ✅ Observed API latency')

// 2. Simulate Job Duration
console.log('\n2. Simulating Worker Job Duration...')
jobDuration.labels('error-processing', 'completed').observe(0.5)
jobDuration.labels('rca-analysis', 'failed').observe(2.5)
console.log('   ✅ Observed Worker duration')

// 3. Simulate Ingestion
console.log('\n3. Simulating Event Ingestion...')
eventsIngested.labels('proj_123', 'error').inc()
eventsIngested.labels('proj_123', 'warning').inc(5)
console.log('   ✅ Incremented ingestion counters')

// 4. Verify Output
console.log('\n4. Verifying Metrics Output...')
try {
    const metrics = await register.metrics()

    // Check specific strings in output
    const checks = [
        'http_request_duration_seconds_bucket',
        'job_processing_duration_seconds_bucket',
        'events_ingested_total',
        'route="/api/v1/projects"',
        'queue_name="error-processing"',
        'type="warning"'
    ]

    let allPassed = true
    checks.forEach(check => {
        if (metrics.includes(check)) {
            console.log(`   ✅ Found metric: ${check}`)
        } else {
            console.log(`   ❌ Mising metric: ${check}`)
            allPassed = false
        }
    })

    if (allPassed) {
        console.log('\n   ✅ ALL METRICS VERIFIED')
    } else {
        console.log('\n   ❌ SOME METRICS MISSING')
    }

} catch (err) {
    console.log('   ❌ Error generating metrics:', err.message)
}

console.log('\n=== Observability Verification Complete ===')
