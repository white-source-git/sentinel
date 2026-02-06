const express = require('express')
const request = require('supertest')

describe('Minimal Express Test', () => {
  const app = express()
  app.get('/', (req, res) => res.status(200).send('OK'))

  test('should work', async () => {
    const res = await request(app).get('/')
    expect(res.status).toBe(200)
    expect(res.text).toBe('OK')
  })
})
