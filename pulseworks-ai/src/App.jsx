import { useEffect, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import Sidebar from './components/Sidebar.jsx'
import SystemBanner from './components/SystemBanner.jsx'
import TaskCard from './components/TaskCard.jsx'
import TaskForm from './components/TaskForm.jsx'
import LoginPage from './components/LoginPage.jsx'
import './App.css'

function App() {
  const [signedInEmail, setSignedInEmail] = useState(() => sessionStorage.getItem('pulseworks.user'))
  const [tasks, setTasks] = useState([])
  const [currentView, setCurrentView] = useState('all')
  const [searchText, setSearchText] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (!signedInEmail) return

    let isActive = true

    const loadTasks = async () => {
      try {
        const response = await fetch('/api/tasks')
        if (!response.ok) throw new Error('Could not load tasks.')
        const nextTasks = await response.json()
        if (isActive) setTasks(nextTasks)
      } catch (error) {
        if (isActive) setActionError(error.message)
      } finally {
        if (isActive) setIsLoading(false)
      }
    }

    loadTasks()
    const pollingId = window.setInterval(loadTasks, 3000)

    const channel = 'BroadcastChannel' in window
      ? new BroadcastChannel('pulseworks-task-sync')
      : null

    if (channel) {
      channel.onmessage = () => loadTasks()
    }

    return () => {
      isActive = false
      window.clearInterval(pollingId)
      channel?.close()
    }
  }, [signedInEmail])

  const filteredTasks = tasks.filter((task) => {
    const matchesView =
      currentView === 'all' ||
      (currentView === 'active' && !task.completed) ||
      (currentView === 'completed' && task.completed)
    const matchesSearch = task.title
      .toLowerCase()
      .includes(searchText.trim().toLowerCase())

    return matchesView && matchesSearch
  })

  const addTask = async (taskDetails) => {
    setActionError('')
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskDetails),
      })
      if (!response.ok) throw new Error('Could not create task.')
      const createdTask = await response.json()
      setTasks((currentTasks) => [createdTask, ...currentTasks])
      notifyTaskChange()
      setCurrentView('all')
      setIsFormOpen(false)
    } catch (error) {
      setActionError(error.message)
    }
  }

  const updateTask = async (taskDetails) => {
    setActionError('')
    try {
      const response = await fetch(`/api/tasks/${editingTask.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskDetails),
      })
      if (!response.ok) throw new Error('Could not update task.')
      const updatedTask = await response.json()
      setTasks((currentTasks) => currentTasks.map((task) => task.id === updatedTask.id ? updatedTask : task))
      notifyTaskChange()
      setEditingTask(null)
    } catch (error) {
      setActionError(error.message)
    }
  }

  const toggleTask = async (taskId) => {
    const task = tasks.find((item) => item.id === taskId)
    if (!task) return
    setActionError('')
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !task.completed }),
      })
      if (!response.ok) throw new Error('Could not update task status.')
      const updatedTask = await response.json()
      setTasks((currentTasks) => currentTasks.map((item) => item.id === taskId ? updatedTask : item))
      notifyTaskChange()
    } catch (error) {
      setActionError(error.message)
    }
  }

  const deleteTask = async (taskId) => {
    setActionError('')
    try {
      const response = await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Could not delete task.')
      setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId))
      notifyTaskChange()
    } catch (error) {
      setActionError(error.message)
    }
  }

  const notifyTaskChange = () => {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('pulseworks-task-sync')
      channel.postMessage({ changedAt: Date.now() })
      channel.close()
    }
  }

  const handleLogin = (email) => {
    sessionStorage.setItem('pulseworks.user', email)
    setSignedInEmail(email)
  }

  const handleLogout = () => {
    sessionStorage.removeItem('pulseworks.user')
    setSignedInEmail(null)
  }

  if (!signedInEmail) {
    return <LoginPage onLogin={handleLogin} />
  }

  const activeCount = tasks.filter((task) => !task.completed).length
  const completedCount = tasks.length - activeCount
  const appName = import.meta.env.VITE_APP_NAME || 'PulseWorks AI'

  return (
    <div className="app-shell">
      <Navbar
        appName={appName}
        searchText={searchText}
        onSearchChange={setSearchText}
        onMenuClick={() => setIsSidebarOpen((isOpen) => !isOpen)}
        userEmail={signedInEmail}
        onLogout={handleLogout}
      />

      <SystemBanner />

      <div className="dashboard-layout">
        <Sidebar
          currentView={currentView}
          isOpen={isSidebarOpen}
          onViewChange={(view) => {
            setCurrentView(view)
            setIsSidebarOpen(false)
          }}
          onCreateTask={() => {
            setIsFormOpen(true)
            setIsSidebarOpen(false)
          }}
          taskCount={tasks.length}
        />

        <main className="dashboard-main">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">YOUR WORKSPACE</p>
              <h1>Good work starts here.</h1>
              <p className="welcome-copy">
                Keep your next steps clear, one task at a time.
              </p>
            </div>
            <button
              type="button"
              className="primary-button desktop-create"
              onClick={() => setIsFormOpen(true)}
            >
              <span aria-hidden="true">＋</span> New task
            </button>
          </div>

          <section className="stats-row" aria-label="Task overview">
            <div className="stat-card">
              <span className="stat-icon purple" aria-hidden="true">▦</span>
              <div>
                <p>Total tasks</p>
                <strong>{tasks.length}</strong>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon blue" aria-hidden="true">◷</span>
              <div>
                <p>In progress</p>
                <strong>{activeCount}</strong>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon green" aria-hidden="true">✓</span>
              <div>
                <p>Completed</p>
                <strong>{completedCount}</strong>
              </div>
            </div>
          </section>

          <section className="tasks-section">
            <div className="section-heading">
              <div>
                <h2>{currentView === 'completed' ? 'Completed tasks' : 'Your tasks'}</h2>
                <p>A little progress adds up.</p>
              </div>
              <span className="task-count">{filteredTasks.length} shown</span>
            </div>

            {actionError && <div className="api-error" role="alert">{actionError}</div>}

            {isLoading ? (
              <div className="empty-state"><h3>Loading tasks...</h3></div>
            ) : filteredTasks.length > 0 ? (
              <div className="task-list">
                {filteredTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggle={toggleTask}
                    onEdit={(selectedTask) => setEditingTask(selectedTask)}
                    onDelete={deleteTask}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <span aria-hidden="true">✦</span>
                <h3>No tasks found</h3>
                <p>Try a different search or add a new task to get started.</p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setIsFormOpen(true)}
                >
                  Create a task
                </button>
              </div>
            )}
          </section>
        </main>
      </div>

      {isFormOpen && (
        <TaskForm onClose={() => setIsFormOpen(false)} onSubmitTask={addTask} />
      )}
      {editingTask && (
        <TaskForm
          initialTask={editingTask}
          onClose={() => setEditingTask(null)}
          onSubmitTask={updateTask}
        />
      )}
    </div>
  )
}

export default App
