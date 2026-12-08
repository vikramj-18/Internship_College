import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'

let api
let dataDirectory
let dataFile

beforeAll(async () => {
  dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'pulseworks-tests-'))
  dataFile = path.join(dataDirectory, 'tasks.json')
  process.env.PULSEWORKS_TASKS_FILE = dataFile

  const { app } = await import('../server.js')
  api = request(app)
})

beforeEach(async () => {
  await fs.writeFile(dataFile, '[]')
})

afterAll(async () => {
  delete process.env.PULSEWORKS_TASKS_FILE
  await fs.rm(dataDirectory, { recursive: true, force: true })
})

describe('task routes', () => {
  test('lists tasks', async () => {
    await fs.writeFile(dataFile, JSON.stringify([{ id: 'existing', title: 'Existing task' }]))

    const response = await api.get('/api/tasks').expect(200)

    expect(response.body).toEqual([{ id: 'existing', title: 'Existing task' }])
  })

  test('creates a task and rejects invalid input', async () => {
    const created = await api.post('/api/tasks').send({
      title: 'Write automated tests',
      description: 'Cover the task API',
      priority: 'High',
      dueDate: '',
    }).expect(201)

    expect(created.body).toMatchObject({
      title: 'Write automated tests',
      description: 'Cover the task API',
      priority: 'High',
      dueDate: '',
      completed: false,
    })
    expect(created.body.id).toEqual(expect.any(String))

    await api.post('/api/tasks').send({ title: 'x', priority: 'Urgent', dueDate: '' }).expect(400)
  })

  test('updates a task and returns 404 for an unknown task', async () => {
    const { body: created } = await api.post('/api/tasks').send({
      title: 'Review API',
      description: '',
      priority: 'Medium',
      dueDate: '',
    }).expect(201)

    const updated = await api.patch(`/api/tasks/${created.id}`).send({ completed: true }).expect(200)
    expect(updated.body).toMatchObject({ id: created.id, completed: true })

    await api.patch('/api/tasks/missing').send({ completed: true }).expect(404)
    await api.patch(`/api/tasks/${created.id}`).send({ unexpected: true }).expect(400)
  })

  test('deletes a task and returns 404 for an unknown task', async () => {
    const { body: created } = await api.post('/api/tasks').send({
      title: 'Remove after review',
      description: '',
      priority: 'Low',
      dueDate: '',
    }).expect(201)

    const deleted = await api.delete(`/api/tasks/${created.id}`).expect(200)
    expect(deleted.body.deleted.id).toBe(created.id)
    await api.get('/api/tasks').expect(200, [])
    await api.delete(`/api/tasks/${created.id}`).expect(404)
  })
})