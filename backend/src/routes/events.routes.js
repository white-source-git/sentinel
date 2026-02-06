import { Router } from 'express'
import { ingestEvent } from '../controllers/events.controller.js'
import { protectProject } from '../middleware/projectAuth.js'
import { enforceQuota } from '../middleware/quota.js'
import { captureEvent } from '../validations/events.validation.js'
import validate from '../middleware/validate.js' // Keeping validate for now, as the snippet didn't explicitly remove it from the final state, only from the route.

const router = Router()

// @route   POST /api/v1/events
// @desc    Ingest error event from SDK
// @access  Private (API Key)
router.post('/', protectProject, enforceQuota, validate(captureEvent), ingestEvent)

export default router
