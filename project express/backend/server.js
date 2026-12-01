import 'dotenv/config'
import express from 'express'
import mongoose from 'mongoose'
import process from 'node:process'

const app = express()
const port = Number(process.env.PORT) || 3000
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pulseworks'
const initialTasks = [
  { id: 1, title: 'Review the team roadmap', completed: false, userId: 1 },
  { id: 2, title: 'Share the weekly project update', completed: true, userId: 2 },
  { id: 3, title: 'Prepare notes for the design review', completed: false, userId: 3 },
  { id: 4, title: 'Follow up on open feedback', completed: false, userId: 1 },
  { id: 5, title: 'Organize the sprint backlog', completed: true, userId: 4 },
  { id: 6, title: 'Plan next week’s priorities', completed: false, userId: 2 },
]

const taskSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  completed: { type: Boolean, required: true, default: false },
  userId: { type: Number, required: true, min: 1, default: 1 },
}, { versionKey: false })

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  sequence: { type: Number, required: true, default: 0 },
}, { versionKey: false })

const Task = mongoose.model('Task', taskSchema)
const Counter = mongoose.model('Counter', counterSchema)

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

function serializeTask(task) {
  return {
    id: task.id,
    title: task.title,
    completed: task.completed,
    userId: task.userId,
  }
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.get('/api/tasks', async (_request, response) => {
  const tasks = await Task.find().sort({ id: 1 }).lean()
  response.json(tasks.map(serializeTask))
})

app.get('/api/tasks/:id', async (request, response) => {
  const id = getTaskId(request.params.id)
  const task = id === null ? null : await Task.findOne({ id }).lean()
  if (!task) return response.status(404).json({ error: 'Task not found.' })
  return response.json(serializeTask(task))
})

app.post('/api/tasks', async (request, response) => {
  const validation = validateTaskInput(request.body, { partial: true })
  if (validation.error) return response.status(400).json({ error: validation.error })
  if (validation.value.title === undefined) {
    return response.status(400).json({ error: 'Title is required.' })
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: 'tasks' },
    { $inc: { sequence: 1 } },
    { upsert: true, new: true },
  )
  const task = await Task.create({
    id: counter.sequence,
    title: validation.value.title,
    completed: validation.value.completed ?? false,
    userId: validation.value.userId ?? 1,
  })
  return response.status(201).json(serializeTask(task))
})

app.put('/api/tasks/:id', async (request, response) => {
  const id = getTaskId(request.params.id)
  if (id === null) return response.status(404).json({ error: 'Task not found.' })

  const validation = validateTaskInput(request.body)
  if (validation.error) return response.status(400).json({ error: validation.error })

  const task = await Task.findOneAndUpdate(
    { id },
    validation.value,
    { new: true, runValidators: true },
  ).lean()
  if (!task) return response.status(404).json({ error: 'Task not found.' })
  return response.json(serializeTask(task))
})

app.patch('/api/tasks/:id', async (request, response) => {
  const id = getTaskId(request.params.id)
  if (id === null) return response.status(404).json({ error: 'Task not found.' })

  const validation = validateTaskInput(request.body, { partial: true })
  if (validation.error) return response.status(400).json({ error: validation.error })

  const task = await Task.findOneAndUpdate(
    { id },
    validation.value,
    { new: true, runValidators: true },
  ).lean()
  if (!task) return response.status(404).json({ error: 'Task not found.' })
  return response.json(serializeTask(task))
})

app.delete('/api/tasks/:id', async (request, response) => {
  const id = getTaskId(request.params.id)
  if (id === null) return response.status(404).json({ error: 'Task not found.' })

  const task = await Task.findOneAndDelete({ id })
  if (!task) return response.status(404).json({ error: 'Task not found.' })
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

async function startServer() {
  await mongoose.connect(mongoUri)

  if (await Task.countDocuments() === 0) {
    await Task.insertMany(initialTasks)
  }

  const highestTask = await Task.findOne().sort({ id: -1 }).select('id').lean()
  await Counter.findOneAndUpdate(
    { _id: 'tasks' },
    { $max: { sequence: highestTask?.id ?? 0 } },
    { upsert: true, new: true },
  )

  app.listen(port, () => {
    console.log(`PulseWorks API listening at http://localhost:${port}`)
  })
}

startServer().catch((error) => {
  console.error('Could not connect to MongoDB or start the API.', error)
  process.exitCode = 1
})
