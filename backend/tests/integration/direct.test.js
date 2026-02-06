console.log('--- TEST FILE START ---')

jest.mock('ioredis', () => {
  console.log('IOREDIS MOCK LOADED')
  return require('ioredis-mock')
})

jest.mock('bullmq', () => {
  console.log('BULLMQ MOCK LOADED')
  return {
    Queue: jest.fn().mockImplementation(() => ({
      add: jest.fn(),
      addBulk: jest.fn(),
      on: jest.fn(),
      close: jest.fn()
    })),
    Worker: jest.fn().mockImplementation(() => ({
      on: jest.fn(),
      close: jest.fn()
    })),
    QueueEvents: jest.fn().mockImplementation(() => ({
      on: jest.fn(),
      close: jest.fn()
    }))
  }
})

const request = require('supertest')
console.log('REQUIRING APP...')
const app = require('../../src/app')
console.log('APP LOADED')

describe('Direct Mock Test', () => {
  test('should load app', () => {
    expect(app).toBeDefined()
  })
})
