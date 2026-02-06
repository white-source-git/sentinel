# Sentinel Development Rules

## Pre-Implementation Checklist

Before starting ANY implementation task:

1. **Read the relevant documentation**
   - `/docs/prd_error_monitoring_root_cause_analysis_platform.md` - Product requirements
   - `/docs/sentinel_system_design.md` - System architecture
   - `/docs/sentinel_api_documentation.md` - API specifications

2. **Read the relevant skill file**
   - `/.agent/skills/mongoose-SKILL.md` - For database models
   - `/.agent/skills/express-api-SKILL.md` - For API routes/controllers
   - `/.agent/skills/auth-SKILL.md` - For authentication
   - `/.agent/skills/bullmq-SKILL.md` - For background workers
   - `/.agent/skills/testing-SKILL.md` - For writing tests

3. **Follow patterns exactly** - Use the templates and examples from skills

4. **Avoid anti-patterns** - Check the "Anti-Patterns" section in each skill

---

## Code Standards

### General

- Always use `async/await` for I/O operations
- Add JSDoc comments to all functions
- Use descriptive variable names
- Keep functions small and focused

### Error Handling

- Use custom error classes from `src/utils/errors.js`
- Always wrap async route handlers with `asyncHandler`
- Never expose internal errors to API responses

### Database

- Always add indexes for frequently queried fields
- Use `.lean()` for read-only queries
- Use atomic operations (`$inc`, `$set`) for updates

### API

- Validate all inputs with Joi schemas
- Use consistent response format `{ success, data, error }`
- Include `requestId` in all responses

### Testing

- Write tests for all new features
- Use fixtures for test data
- Clean up after each test

---

## Git Workflow

1. Create feature branch: `feature/feature-name`
2. Write code following skills
3. Write tests
4. Run lint: `npm run lint`
5. Run tests: `npm test`
6. Commit with conventional format: `feat: add feature X`

---

## File Naming

- Routes: `{resource}.routes.js`
- Controllers: `{resource}.controller.js`
- Services: `{resource}.service.js`
- Models: `{Resource}.js` (PascalCase)
- Tests: `{name}.test.js`
