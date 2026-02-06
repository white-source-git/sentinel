import { AppError } from '../utils/errors.js'

/**
 * Validate request body/params/query against a Joi schema
 */
const validate = (schema, property = 'body') => {
    return (req, res, next) => {
        const { error } = schema.validate(req[property], {
            abortEarly: false,
            stripUnknown: true
        })

        if (error) {
            const message = error.details.map((detail) => detail.message).join(', ')
            throw new AppError(message, 400)
        }

        next()
    }
}

export default validate
