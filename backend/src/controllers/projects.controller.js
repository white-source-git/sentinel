import asyncHandler from '../middleware/asyncHandler.js'
import { AppError } from '../utils/errors.js'
import * as ProjectService from '../services/project.service.js'

/**
 * @desc    Get all projects for current user
 * @route   GET /api/v1/projects
 * @access  Private
 */
export const getProjects = asyncHandler(async (req, res) => {
    const projects = await ProjectService.getProjectsByOwner(req.user._id)

    res.status(200).json({
        success: true,
        data: projects
    })
})

/**
 * @desc    Create new project
 * @route   POST /api/v1/projects
 * @access  Private
 */
export const createProject = asyncHandler(async (req, res) => {
    const { name, slug } = req.body

    if (!name) {
        throw new AppError('Project name is required', 400)
    }

    const { project, rawApiKey } = await ProjectService.createProject({
        name,
        slug,
        ownerId: req.user._id
    })

    res.status(201).json({
        success: true,
        data: {
            id: project._id,
            name: project.name,
            slug: project.slug,
            apiKey: rawApiKey // Only shown once
        }
    })
})
