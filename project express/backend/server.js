import express from 'express'
import process from 'node:process'

const app = express()
const port = Number(process.env.PORT) || 3000
const tasks = [
  { id: 1, title: 'Review the team roadmap', completed: false, userId: 1 },
  { id: 2, title: 'Share the weekly project update', completed: true, userId: 2 },
  { id: 3, title: 'Prepare notes for the design review', completed: false, userId: 3 },
  { id: 4, title: 'Follow up on open feedback', completed: false, userId: 1 },
  { id: 5, title: 'Organize the sprint backlog', completed: true, userId: 4 },
  { id: 6, title: 'Plan next week’s priorities', completed: false, userId: 2 },
]
let nextTaskId = tasks.length + 1

app.use(express.json({ limit: '16kb' }))

function validateTaskInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' }
  }

  const allowedFields = ['title', 'completed', 'userId']
  const unknownFields = Object.keys(body).filter((field) => !allowedFields.includes(field))
  if (unknownFields.length) {
    return { error: `Unknown task field: ${unknownFields.join(', ')}.` }
  }

  if (partial && Object.keys(body).length === 0) {
    return { error: 'Provide at least one task field to update.' }
  }

  if (!partial && typeof body.title !== 'string') {
    return { error: 'Title is required and must be a string.' }
  }
  if (body.title !== undefined && (!body.title.trim() || body.title.trim().length > 200)) {
    return { error: 'Title must contain 1 to 200 characters.' }
  }
  if (body.completed !== undefined && typeof body.completed !== 'boolean') {
    return { error: 'Completed must be a boolean.' }
  }
  if (body.userId !== undefined && (!Number.isInteger(body.userId) || body.userId < 1)) {
    return { error: 'User ID must be a positive integer.' }
  }
  if (!partial && body.completed === undefined) {
    return { error: 'Completed is required and must be a boolean.' }
  }
  if (!partial && body.userId === undefined) {
    return { error: 'User ID is required and must be a positive integer.' }
  }

  return {
    value: {
      ...(body.title !== undefined && { title: body.title.trim() }),
      ...(body.completed !== undefined && { completed: body.completed }),
      ...(body.userId !== undefined && { userId: body.userId }),
    },
  }
}

function getTaskId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.get('/api/tasks', (_request, response) => {
  response.json(tasks)
})

app.get('/api/tasks/:id', (request, response) => {
  const id = getTaskId(request.params.id)
  const task = tasks.find((item) => item.id === id)
  if (!task) return response.status(404).json({ error: 'Task not found.' })
  return response.json(task)
})

app.post('/api/tasks', (request, response) => {
  const validation = validateTaskInput(request.body, { partial: true })
  if (validation.error) return response.status(400).json({ error: validation.error })
  if (validation.value.title === undefined) {
    return response.status(400).json({ error: 'Title is required.' })
  }

  const task = {
    id: nextTaskId++,
    title: validation.value.title,
    completed: validation.value.completed ?? false,
    userId: validation.value.userId ?? 1,
  }
  tasks.push(task)
  return response.status(201).json(task)
})

app.put('/api/tasks/:id', (request, response) => {
  const id = getTaskId(request.params.id)
  const taskIndex = tasks.findIndex((item) => item.id === id)
  if (taskIndex === -1) return response.status(404).json({ error: 'Task not found.' })

  const validation = validateTaskInput(request.body)
  if (validation.error) return response.status(400).json({ error: validation.error })

  const task = { id, ...validation.value }
  tasks[taskIndex] = task
  return response.json(task)
})

app.patch('/api/tasks/:id', (request, response) => {
  const id = getTaskId(request.params.id)
  const taskIndex = tasks.findIndex((item) => item.id === id)
  if (taskIndex === -1) return response.status(404).json({ error: 'Task not found.' })

  const validation = validateTaskInput(request.body, { partial: true })
  if (validation.error) return response.status(400).json({ error: validation.error })

  const task = { ...tasks[taskIndex], ...validation.value }
  tasks[taskIndex] = task
  return response.json(task)
})

app.delete('/api/tasks/:id', (request, response) => {
  const id = getTaskId(request.params.id)
  const taskIndex = tasks.findIndex((item) => item.id === id)
  if (taskIndex === -1) return response.status(404).json({ error: 'Task not found.' })

  tasks.splice(taskIndex, 1)
  return response.status(204).end()
})

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' })
})

app.use((error, _request, response, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ error: 'Request body must contain valid JSON.' })
  }
  if (response.headersSent) return next(error)
  console.error('Unhandled API error.', error)
  return response.status(500).json({ error: 'An unexpected server error occurred.' })
})

app.listen(port, () => {
  console.log(`PulseWorks API listening at http://localhost:${port}`)
})
