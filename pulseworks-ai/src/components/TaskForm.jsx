import { useState } from 'react'
import { taskSchema } from '../schemas/taskSchema.js'

const emptyForm = {
  title: '',
  description: '',
  priority: 'Medium',
  dueDate: '',
}

function TaskForm({ onClose, onSubmitTask, initialTask = null }) {
  const [formData, setFormData] = useState(initialTask ? {
    title: initialTask.title,
    description: initialTask.description || '',
    priority: initialTask.priority,
    dueDate: initialTask.dueDate || '',
  } : emptyForm)
  const [errors, setErrors] = useState({})

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((currentData) => ({ ...currentData, [name]: value }))
    setErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    const result = taskSchema.safeParse(formData)
    if (!result.success) {
      const nextErrors = {}
      result.error.issues.forEach((issue) => {
        const fieldName = issue.path[0]
        if (fieldName) nextErrors[fieldName] = issue.message
      })
      setErrors(nextErrors)
      return
    }

    onSubmitTask(result.data)
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section
        className="task-form-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="form-heading">
          <div>
            <p className="eyebrow">MAKE A PLAN</p>
            <h2 id="task-form-title">{initialTask ? 'Edit task' : 'Create a task'}</h2>
            <p>{initialTask ? 'Update the task details.' : 'Add a few details to get started.'}</p>
          </div>
          <button
            type="button"
            className="close-button"
            onClick={onClose}
            aria-label="Close task form"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <label className="form-label" htmlFor="task-title">Task name</label>
          <input
            id="task-title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="For example, prepare meeting notes"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'title-error' : undefined}
          />
          {errors.title && <p className="field-error" id="title-error">{errors.title}</p>}

          <label className="form-label" htmlFor="task-description">
            Description <span>(optional)</span>
          </label>
          <textarea
            id="task-description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="What needs to be done?"
            rows="3"
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'description-error' : undefined}
          />
          {errors.description && (
            <p className="field-error" id="description-error">{errors.description}</p>
          )}

          <div className="form-two-columns">
            <div>
              <label className="form-label" htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                name="priority"
                value={formData.priority}
                onChange={handleChange}
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="task-due-date">Due date</label>
              <input
                id="task-due-date"
                name="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={handleChange}
                aria-invalid={Boolean(errors.dueDate)}
                aria-describedby={errors.dueDate ? 'due-date-error' : undefined}
              />
              {errors.dueDate && (
                <p className="field-error" id="due-date-error">{errors.dueDate}</p>
              )}
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-button">
              {initialTask ? 'Save changes' : 'Add task'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default TaskForm
