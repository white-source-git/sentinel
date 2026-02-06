import { httpRequestDuration } from '../config/metrics.js'

/**
 * Middleware to measure HTTP request duration for Prometheus
 */
export const metricsMiddleware = (req, res, next) => {
    const start = Date.now()

    res.on('finish', () => {
        const durationSeconds = (Date.now() - start) / 1000

        // Attempt to get the route path (e.g., /api/v1/projects/:id)
        // If route was not matched (404), use 'unknown_route' or just '404'
        // We avoid req.path or req.url to prevent high cardinality with IDs
        let route = 'unknown_route'

        if (req.route && req.route.path) {
            // Concatenate baseUrl (e.g., /api/v1) with route path
            route = (req.baseUrl || '') + req.route.path
        } else if (res.statusCode === 404) {
            route = 'not_found'
        }

        httpRequestDuration
            .labels(req.method, route, res.statusCode.toString())
            .observe(durationSeconds)
    })

    next()
}
