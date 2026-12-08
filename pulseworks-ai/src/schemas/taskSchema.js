import { z } from 'zod'

export const taskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title needs at least 3 characters.')
      .max(80, 'Title must be 80 characters or less.'),
    description: z
      .string()
      .trim()
      .max(250, 'Description must be 250 characters or less.'),
    priority: z.enum(['Low', 'Medium', 'High']),
    dueDate: z.string().refine(
      (value) => value === '' || !Number.isNaN(Date.parse(value)),
      'Enter a valid date.',
    ),
  })
  .strict()
