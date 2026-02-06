import { Router } from 'express'
import eventRoutes from './events.routes.js'
import authRoutes from './auth.routes.js'
import projectRoutes from './projects.routes.js'
import errorRoutes from './errors.routes.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/events', eventRoutes)

// Dashboard Routes
router.use('/projects', projectRoutes)
router.use('/errors', errorRoutes)

export default router
