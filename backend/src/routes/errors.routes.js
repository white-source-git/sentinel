import { Router } from 'express'
import * as errorsController from '../controllers/errors.controller.js'
import { protect } from '../middleware/auth.js'

// mergeParams required to access :projectId from parent router
const router = Router({ mergeParams: true })

router.use(protect) // All error routes require JWT

router.get('/', errorsController.getErrors)
router.get('/:id', errorsController.getError)

export default router
