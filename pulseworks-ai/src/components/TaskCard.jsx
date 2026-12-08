function TaskCard({ task, onToggle, onEdit, onDelete }) {
  const dueLabel = task.dueDate
    ? new Date(`${task.dueDate}T00:00:00`).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : 'No deadline'

  return (
    <article className={`task-card ${task.completed ? 'task-card-completed' : ''}`}>
      <button
        type="button"
        className={`task-check ${task.completed ? 'task-check-done' : ''}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? `Mark ${task.title} as in progress` : `Complete ${task.title}`}
        aria-pressed={task.completed}
      >
        {task.completed ? '✓' : ''}
      </button>

      <div className="task-content">
        <div className="task-title-row">
          <h3>{task.title}</h3>
          <span className={`priority priority-${task.priority.toLowerCase()}`}>
            <span aria-hidden="true">●</span> {task.priority}
          </span>
        </div>
        <p>{task.description || 'No description added.'}</p>
        <div className="task-meta">
          <span aria-hidden="true">◷</span>
          <span>{dueLabel}</span>
          <span className="task-tag">{task.completed ? 'Completed' : 'Personal'}</span>
        </div>
        <div className="task-actions">
          <button type="button" onClick={() => onEdit(task)}>Edit</button>
          <button type="button" className="delete-task" onClick={() => onDelete(task.id)}>Delete</button>
        </div>
      </div>
    </article>
  )
}

export default TaskCard
