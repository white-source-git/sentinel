import { Router } from 'express'
import * as projectsController from '../controllers/projects.controller.js'
import errorRoutes from './errors.routes.js'
import { protect } from '../middleware/auth.js'

const router = Router()

router.use(protect) // All project routes require JWT

router.route('/')
    .get(projectsController.getProjects)
    .post(projectsController.createProject)

// Re-route errors to error router
router.use('/:projectId/errors', errorRoutes)

export default router
