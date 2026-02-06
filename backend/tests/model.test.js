const dbHandler = require('./helpers/db')
const User = require('../src/models/User')

describe('Model Test', () => {
  beforeAll(async () => await dbHandler.connect())
  afterAll(async () => await dbHandler.closeDatabase())

  test('should create user', async () => {
    const user = await User.create({
      name: 'Test',
      email: 'test@test.com',
      password: 'password'
    })
    expect(user.name).toBe('Test')
  })
})
