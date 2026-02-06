import Joi from 'joi'

const eventSchema = Joi.object({
    eventId: Joi.string().required(),
    timestamp: Joi.alternatives().try(Joi.date().iso(), Joi.number()).default(() => new Date()),
    message: Joi.string().required().max(500),
    stack: Joi.string().required().max(10000),
    type: Joi.string().required(),
    environment: Joi.string().default('production'),
    release: Joi.string().optional(),
    context: Joi.object({
        user: Joi.object({
            id: Joi.string(),
            email: Joi.string().email(),
            ip_address: Joi.string().ip()
        }),
        browser: Joi.object({
            name: Joi.string(),
            version: Joi.string()
        }),
        os: Joi.object({
            name: Joi.string(),
            version: Joi.string()
        }),
        request: Joi.object({
            url: Joi.string().uri(),
            method: Joi.string().uppercase(),
            headers: Joi.object()
        }),
        tags: Joi.object().max(20),
        custom: Joi.object()
    })
})

export const captureEvent = Joi.object({
    events: Joi.array().items(eventSchema).min(1).max(100).required()
})
