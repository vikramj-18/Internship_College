import express from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'

const app = express()
const port = Number(process.env.PORT || 3000)
const dataFile = process.env.PULSEWORKS_TASKS_FILE || path.resolve(process.cwd(), 'data', 'tasks.json')

const taskInputSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(250).default(''),
  priority: z.enum(['Low', 'Medium', 'High']),
  dueDate: z.string().refine((value) => value === '' || !Number.isNaN(Date.parse(value)), 'Enter a valid date.'),
}).strict()

app.use(express.json({ limit: '100kb' }))

async function readTasks() {
  try {
    return JSON.parse(await fs.readFile(dataFile, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function writeTasks(tasks) {
  await fs.mkdir(path.dirname(dataFile), { recursive: true })
  const temporaryFile = `${dataFile}.tmp`
  await fs.writeFile(temporaryFile, JSON.stringify(tasks, null, 2))
  await fs.rename(temporaryFile, dataFile)
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'PulseWorks API' })
})

app.get('/api/tasks', async (_request, response, next) => {
  try {
    response.json(await readTasks())
  } catch (error) {
    next(error)
  }
})

app.post('/api/tasks', async (request, response, next) => {
  try {
    const result = taskInputSchema.safeParse(request.body)
    if (!result.success) {
      return response.status(400).json({ error: 'Invalid task', issues: result.error.issues })
    }

    const tasks = await readTasks()
    const task = {
      id: crypto.randomUUID(),
      ...result.data,
      completed: false,
      createdAt: new Date().toISOString(),
    }
    await writeTasks([task, ...tasks])
    response.status(201).json(task)
  } catch (error) {
    next(error)
  }
})

app.patch('/api/tasks/:id', async (request, response, next) => {
  try {
    const allowedFields = z.object({
      title: z.string().trim().min(3).max(80).optional(),
      description: z.string().trim().max(250).optional(),
      priority: z.enum(['Low', 'Medium', 'High']).optional(),
      dueDate: z.string().refine((value) => value === '' || !Number.isNaN(Date.parse(value)), 'Enter a valid date.').optional(),
      completed: z.boolean().optional(),
    }).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required.')

    const result = allowedFields.safeParse(request.body)
    if (!result.success) {
      return response.status(400).json({ error: 'Invalid task update', issues: result.error.issues })
    }

    const tasks = await readTasks()
    const index = tasks.findIndex((task) => task.id === request.params.id)
    if (index === -1) return response.status(404).json({ error: 'Task not found' })

    const updatedTask = { ...tasks[index], ...result.data, updatedAt: new Date().toISOString() }
    tasks[index] = updatedTask
    await writeTasks(tasks)
    response.json(updatedTask)
  } catch (error) {
    next(error)
  }
})

app.delete('/api/tasks/:id', async (request, response, next) => {
  try {
    const tasks = await readTasks()
    const index = tasks.findIndex((task) => task.id === request.params.id)
    if (index === -1) return response.status(404).json({ error: 'Task not found' })

    const [deletedTask] = tasks.splice(index, 1)
    await writeTasks(tasks)
    response.json({ deleted: deletedTask })
  } catch (error) {
    next(error)
  }
})

if (process.env.NODE_ENV === 'production') {
  const distDirectory = path.resolve(process.cwd(), 'dist')
  app.use(express.static(distDirectory))
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api/')) return next()
    response.sendFile(path.join(distDirectory, 'index.html'))
  })
}

app.use((error, _request, response, _next) => {
  console.error(error)
  response.status(500).json({ error: 'Internal server error' })
})

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  app.listen(port, '0.0.0.0', () => {
    console.log(`PulseWorks API listening on http://localhost:${port}`)
  })
}

export { app }
