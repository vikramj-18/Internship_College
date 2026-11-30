import { useEffect, useMemo, useState } from 'react'
import { createTask, deleteTask, getTasks, updateTask } from '../frontend/api.js'
import './App.css'

const SETTINGS_KEY = 'pulseworks-preferences'
const ROUTES = ['tasks', 'analytics', 'settings']

const defaultSettings = {
  emailUpdates: true,
  weeklySummary: false,
  compactView: false,
}

function getRoute() {
  const route = window.location.hash.slice(1).toLowerCase()
  return ROUTES.includes(route) ? route : 'tasks'
}

function readSettings() {
  try {
    const saved = window.localStorage.getItem(SETTINGS_KEY)
    if (!saved) return { ...defaultSettings }

    const parsed = JSON.parse(saved)
    return {
      emailUpdates: typeof parsed.emailUpdates === 'boolean'
        ? parsed.emailUpdates
        : defaultSettings.emailUpdates,
      weeklySummary: typeof parsed.weeklySummary === 'boolean'
        ? parsed.weeklySummary
        : defaultSettings.weeklySummary,
      compactView: typeof parsed.compactView === 'boolean'
        ? parsed.compactView
        : defaultSettings.compactView,
    }
  } catch (error) {
    console.error('Could not read workspace preferences.', error)
    return { ...defaultSettings }
  }
}

function Icon({ name, size = 20, className }) {
  const common = {
    'aria-hidden': true,
    className,
    fill: 'none',
    height: size,
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeWidth: 1.7,
    viewBox: '0 0 24 24',
    width: size,
  }

  const paths = {
    tasks: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8 12 2.3 2.3L16 8.8" /></>,
    analytics: <><path d="M4 19V5" /><path d="M4 19h16" /><path d="m7 15 3-4 3 2 5-7" /></>,
    settings: <><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" /><path d="m19.4 15 .1.1 1.2.9-1.2 2.1-1.4-.5a8 8 0 0 1-1.7 1l-.2 1.5h-2.4l-.3-1.5a8 8 0 0 1-1.8-1l-1.4.5-1.2-2.1 1.2-.9a7 7 0 0 1 0-2l-1.2-.9 1.2-2.1 1.4.5a8 8 0 0 1 1.8-1l.3-1.5h2.4l.2 1.5a8 8 0 0 1 1.7 1l1.4-.5 1.2 2.1-1.2.9a7 7 0 0 1 0 2Z" transform="translate(-1 -1) scale(.96)" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    sparkles: <><path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
  }

  return <svg {...common}>{paths[name]}</svg>
}

function App() {
  const [route, setRoute] = useState(getRoute)
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [savingTask, setSavingTask] = useState(false)
  const [settings, setSettings] = useState(readSettings)
  const [settingsMessage, setSettingsMessage] = useState('')
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date()).toUpperCase()

  useEffect(() => {
    function syncRoute() {
      setRoute(getRoute())
    }

    if (!window.location.hash) {
      window.history.replaceState(null, '', '#tasks')
    }

    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function fetchTasks() {
      setLoading(true)
      setLoadError('')

      try {
        const data = await getTasks({ signal: controller.signal })
        if (!Array.isArray(data)) {
          throw new Error('Task service returned an unexpected response shape.')
        }

        const validTasks = data.filter(
          (task) =>
            task !== null &&
            typeof task === 'object' &&
            Number.isInteger(task.id) &&
            typeof task.title === 'string' &&
            typeof task.completed === 'boolean' &&
            Number.isInteger(task.userId),
        )

        if (!validTasks.length && data.length) {
          throw new Error('Task service returned no valid task records.')
        }

        setTasks(validTasks.map((task) => ({
          id: task.id,
          title: task.title,
          completed: task.completed,
          userId: task.userId,
        })))
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Could not load tasks from the API.', error)
          setLoadError('Tasks could not be loaded. Check your connection and try again.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchTasks()
    return () => controller.abort()
  }, [refreshKey])

  const completedCount = tasks.filter((task) => task.completed).length
  const openCount = tasks.length - completedCount
  const progress = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'open' && !task.completed) ||
        (filter === 'completed' && task.completed)
      return matchesFilter && (!query || task.title.toLowerCase().includes(query))
    })
  }, [filter, search, tasks])

  async function toggleTask(task) {
    setActionError('')
    try {
      const updatedTask = await updateTask(task.id, { completed: !task.completed })
      setTasks((currentTasks) =>
        currentTasks.map((currentTask) =>
          currentTask.id === task.id ? updatedTask : currentTask,
        ),
      )
    } catch (error) {
      console.error('Could not update task.', error)
      setActionError('That task could not be updated. Please try again.')
    }
  }

  async function handleCreateTask(event) {
    event.preventDefault()
    const title = newTaskTitle.trim()
    if (!title) return

    setSavingTask(true)
    setActionError('')
    try {
      const task = await createTask({ title })
      setTasks((currentTasks) => [task, ...currentTasks])
      setNewTaskTitle('')
    } catch (error) {
      console.error('Could not create task.', error)
      setActionError('That task could not be created. Please try again.')
    } finally {
      setSavingTask(false)
    }
  }

  async function handleDeleteTask(taskId) {
    setActionError('')
    try {
      await deleteTask(taskId)
      setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId))
    } catch (error) {
      console.error('Could not delete task.', error)
      setActionError('That task could not be deleted. Please try again.')
    }
  }

  function saveSettings(nextSettings) {
    setSettings(nextSettings)
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(nextSettings))
      setSettingsMessage('Your preferences have been saved.')
    } catch (error) {
      console.error('Could not save workspace preferences.', error)
      setSettingsMessage('Preferences apply for this session but could not be saved.')
    }
  }

  const pageTitles = {
    tasks: ['Tasks', 'Plan, track, and get things done.'],
    analytics: ['Analytics', 'A clearer view of your team’s momentum.'],
    settings: ['Settings', 'Make PulseWorks feel like your workspace.'],
  }

  return (
    <div className={`workspace${settings.compactView ? ' compact-view' : ''}`}>
      <aside className="sidebar">
        <a className="brand" href="#tasks" aria-label="PulseWorks AI home">
          <span className="brand-icon"><Icon name="sparkles" size={19} /></span>
          <span className="brand-name">pulse<span>works</span><small>AI</small></span>
        </a>

        <div className="workspace-switcher">
          <div className="workspace-avatar">P</div>
          <div className="workspace-switcher-copy">
            <span className="switcher-label">WORKSPACE</span>
            <strong>PulseWorks Studio</strong>
          </div>
          <span className="switcher-dots" aria-hidden="true">•••</span>
        </div>

        <p className="nav-section-label">WORKSPACE</p>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {ROUTES.map((item) => (
            <a
              aria-current={route === item ? 'page' : undefined}
              className={`sidebar-link${route === item ? ' selected' : ''}`}
              href={`#${item}`}
              key={item}
            >
              <Icon name={item} size={19} />
              <span>{item.charAt(0).toUpperCase() + item.slice(1)}</span>
              {item === 'tasks' && <span className="nav-count">{tasks.length || '—'}</span>}
              {item === 'analytics' && <Icon className="nav-chevron" name="chevron" size={15} />}
            </a>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-upgrade">
          <div className="upgrade-sparkle"><Icon name="sparkles" size={16} /></div>
          <strong>A little more focus.</strong>
          <p>Let AI take the busywork off your plate.</p>
          <button type="button" onClick={() => { window.location.hash = '#analytics' }}>
            Explore insights <Icon name="arrow" size={15} />
          </button>
        </div>
        <div className="profile-card">
          <div className="profile-avatar">JD</div>
          <div className="profile-copy">
            <strong>Jordan Davis</strong>
            <span>Workspace owner</span>
          </div>
          <span className="profile-menu" aria-hidden="true">•••</span>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>PulseWorks Studio</span>
            <Icon name="chevron" size={14} />
            <strong>{pageTitles[route][0]}</strong>
          </div>
          <div className="topbar-actions">
            <label className="global-search">
              <Icon name="search" size={17} />
              <input
                aria-label="Search tasks"
                onChange={(event) => {
                  setSearch(event.target.value)
                  if (route !== 'tasks') window.location.hash = '#tasks'
                }}
                placeholder="Search anything..."
                value={search}
              />
              <kbd>⌘ K</kbd>
            </label>
            <button aria-label="Notifications" className="icon-button notification-button" type="button">
              <Icon name="bell" size={19} />
              <span />
            </button>
            <div className="topbar-avatar">JD</div>
          </div>
        </header>

        <main className="page-content">
          <div className="page-heading">
            <div>
              <p className="date-line">{formattedDate} <span className="date-sparkle">✦</span></p>
              <h1>{pageTitles[route][0]}<span className="heading-period">.</span></h1>
              <p className="page-subtitle">{pageTitles[route][1]}</p>
            </div>
            <div className="heading-actions">
              <span className="team-presence"><i /> Your team is in focus</span>
              {route === 'tasks' && (
                <button className="primary-button" onClick={() => setFilter('open')} type="button">
                  <Icon name="plus" size={17} /> Focus on open tasks
                </button>
              )}
            </div>
          </div>

          {route === 'tasks' && (
            <>
              <section className="stats-grid" aria-label="Task overview">
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon purple"><Icon name="tasks" size={18} /></span><span className="stat-trend positive">LOCAL API</span></div>
                  <span className="stat-label">Total tasks</span>
                  <strong className="stat-number">{loading ? '—' : tasks.length}</strong>
                  <span className="stat-footnote">Across your workspace</span>
                </article>
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon orange"><Icon name="clock" size={18} /></span><span className="stat-trend neutral">In progress</span></div>
                  <span className="stat-label">Open tasks</span>
                  <strong className="stat-number">{loading ? '—' : openCount}</strong>
                  <span className="stat-footnote">Ready for your attention</span>
                </article>
                <article className="stat-card">
                  <div className="stat-top"><span className="stat-icon green"><Icon name="check" size={18} /></span><span className="stat-trend positive">From API</span></div>
                  <span className="stat-label">Completed</span>
                  <strong className="stat-number">{loading ? '—' : completedCount}</strong>
                  <span className="stat-footnote">Nice work, keep it going</span>
                </article>
                <article className="stat-card progress-stat">
                  <div className="stat-top"><span className="stat-icon blue"><Icon name="analytics" size={18} /></span><span className="stat-period">SNAPSHOT</span></div>
                  <span className="stat-label">Completion rate</span>
                  <strong className="stat-number">{loading ? '—' : `${progress}%`}</strong>
                  <div className="mini-progress"><span style={{ width: `${progress}%` }} /></div>
                </article>
              </section>

              <section className="task-panel" aria-labelledby="task-list-title">
                <div className="panel-heading">
                  <div>
                    <div className="panel-title-row"><h2 id="task-list-title">Your tasks</h2><span className="task-total">{loading ? '...' : tasks.length}</span></div>
                    <p>A little progress goes a long way.</p>
                  </div>
                  <div className="task-panel-tools">
                    <div className="task-filters" aria-label="Filter tasks">
                      {['all', 'open', 'completed'].map((item) => (
                        <button
                          aria-pressed={filter === item}
                          className={filter === item ? 'filter-active' : ''}
                          key={item}
                          onClick={() => setFilter(item)}
                          type="button"
                        >
                          {item.charAt(0).toUpperCase() + item.slice(1)}
                        </button>
                      ))}
                    </div>
                    <button className="more-button" aria-label="More task options" type="button">•••</button>
                  </div>
                </div>

                <form className="task-create-form" onSubmit={handleCreateTask}>
                  <input
                    aria-label="New task title"
                    maxLength={200}
                    onChange={(event) => setNewTaskTitle(event.target.value)}
                    placeholder="Add a task to your workspace..."
                    value={newTaskTitle}
                  />
                  <button className="primary-button" disabled={savingTask || !newTaskTitle.trim()} type="submit">
                    <Icon name="plus" size={15} /> {savingTask ? 'Adding...' : 'Add task'}
                  </button>
                </form>
                {actionError && <p className="task-action-error" role="alert">{actionError}</p>}

                {loading && (
                  <div className="task-state" aria-live="polite">
                    <span className="spinner" />
                    <p>Gathering your tasks...</p>
                  </div>
                )}
                {!loading && loadError && (
                  <div className="task-state error-state" role="alert">
                    <span className="state-symbol">!</span>
                    <p>{loadError}</p>
                    <button className="text-button" onClick={() => setRefreshKey((key) => key + 1)} type="button">Try again</button>
                  </div>
                )}
                {!loading && !loadError && filteredTasks.length === 0 && (
                  <div className="task-state">
                    <span className="state-symbol"><Icon name="check" size={20} /></span>
                    <p>{search ? 'No tasks match your search.' : 'Nothing here right now. Enjoy the breathing room.'}</p>
                  </div>
                )}
                {!loading && !loadError && filteredTasks.length > 0 && (
                  <ul className="task-list">
                    {filteredTasks.map((task, index) => (
                      <li className={`task-row${task.completed ? ' task-complete' : ''}`} key={task.id}>
                        <button
                          aria-label={`${task.completed ? 'Mark as open' : 'Mark as complete'}: ${task.title}`}
                          aria-pressed={task.completed}
                          className={`task-checkbox${task.completed ? ' checked' : ''}`}
                          onClick={() => toggleTask(task)}
                          type="button"
                        >
                          {task.completed && <Icon name="check" size={14} />}
                        </button>
                        <span className="task-color-dot" style={{ '--task-hue': (index * 47 + 255) % 360 }} />
                        <span className="task-title">{task.title}</span>
                        <span className="task-owner"><span className={`owner-avatar owner-${task.userId % 5}`}>{String.fromCharCode(65 + task.userId % 26)}</span> API user {task.userId}</span>
                        <span className={`task-status${task.completed ? ' status-done' : ' status-open'}`}>
                          <i />{task.completed ? 'Completed' : 'Open'}
                        </span>
                        <button
                          aria-label={`Delete task: ${task.title}`}
                          className="row-more"
                          onClick={() => handleDeleteTask(task.id)}
                          title="Delete task"
                          type="button"
                        >×</button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="panel-footer">
                  <span>{loading ? 'Loading tasks' : `Showing ${filteredTasks.length} of ${tasks.length} tasks`}</span>
                  <a href="#analytics">View analytics <Icon name="arrow" size={14} /></a>
                </div>
              </section>
            </>
          )}

          {route === 'analytics' && (
            <section className="analytics-layout">
              <div className="analytics-cards">
                <article className="analytics-card"><span className="analytics-label">Tasks in workspace</span><strong>{loading ? '—' : tasks.length}</strong><span>Loaded from your task source</span></article>
                <article className="analytics-card"><span className="analytics-label">Completed</span><strong>{loading ? '—' : completedCount}</strong><span>Marked complete this session</span></article>
                <article className="analytics-card"><span className="analytics-label">Completion rate</span><strong>{loading ? '—' : `${progress}%`}</strong><span>Completed tasks / total tasks</span></article>
              </div>
              <div className="analytics-main-card">
                <div className="panel-heading">
                  <div><h2>Workspace progress</h2><p>A live snapshot of tasks returned by the API.</p></div>
                  <span className="chart-period">CURRENT SNAPSHOT</span>
                </div>
                {loading ? <div className="task-state"><span className="spinner" /><p>Loading workspace data...</p></div> : loadError ? (
                  <div className="task-state error-state" role="alert"><p>{loadError}</p><button className="text-button" onClick={() => setRefreshKey((key) => key + 1)} type="button">Try again</button></div>
                ) : (
                  <div className="analytics-chart">
                    <div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
                    <div className="chart-area">
                      <div className="chart-grid"><i /><i /><i /><i /><i /></div>
                      <div className="chart-bars">
                        <div className="chart-bar-group"><div className="chart-bar-wrap"><span className="chart-bar completed-bar" style={{ height: `${Math.max(progress, 5)}%` }} /></div><span>Completed</span></div>
                        <div className="chart-bar-group"><div className="chart-bar-wrap"><span className="chart-bar open-bar" style={{ height: `${Math.max(100 - progress, 5)}%` }} /></div><span>In progress</span></div>
                      </div>
                    </div>
                  </div>
                )}
                {!loading && !loadError && <div className="chart-legend"><span><i className="legend-complete" />Completed <strong>{completedCount}</strong></span><span><i className="legend-open" />In progress <strong>{openCount}</strong></span></div>}
              </div>
              <div className="insight-card">
                <div className="insight-icon"><Icon name="sparkles" size={20} /></div>
                <div><span className="insight-kicker">PULSE INSIGHT</span><h3>{progress >= 50 ? 'You’re building great momentum.' : 'Every task checked off moves you forward.'}</h3><p>Your workspace has {openCount} open {openCount === 1 ? 'task' : 'tasks'} and {completedCount} completed. Keep your next step small and focused.</p></div>
              </div>
            </section>
          )}

          {route === 'settings' && (
            <section className="settings-layout">
              <div className="settings-intro">
                <div className="settings-avatar">JD</div>
                <div><h2>Jordan Davis</h2><p>jordan@pulseworks.ai · Workspace owner</p></div>
                <button className="secondary-button" type="button">Edit profile</button>
              </div>
              <div className="settings-section">
                <div className="settings-section-heading"><h2>Preferences</h2><p>Choose how PulseWorks keeps you in the loop.</p></div>
                <SettingToggle
                  description="Get updates when tasks change or are assigned to you."
                  label="Email notifications"
                  checked={settings.emailUpdates}
                  onChange={(checked) => saveSettings({ ...settings, emailUpdates: checked })}
                />
                <SettingToggle
                  description="Receive a weekly snapshot of your workspace progress."
                  label="Weekly summary"
                  checked={settings.weeklySummary}
                  onChange={(checked) => saveSettings({ ...settings, weeklySummary: checked })}
                />
                <SettingToggle
                  description="Use a denser task list to fit more on your screen."
                  label="Compact task list"
                  checked={settings.compactView}
                  onChange={(checked) => saveSettings({ ...settings, compactView: checked })}
                />
                <p aria-live="polite" className="settings-message" role="status">{settingsMessage}</p>
              </div>
              <div className="settings-section api-settings">
                <div className="settings-section-heading"><h2>Connected data</h2><p>Workspace tasks are managed by your Express API.</p></div>
                <div className="api-row"><span className={`api-status-dot${loadError ? ' api-status-error' : ''}`} /><div><strong>Local Express API</strong><span>Task data is stored in server memory</span></div><span className={`connected-label${loadError ? ' connection-error' : ''}`}>{loading ? 'Checking' : loadError ? 'Unavailable' : 'Connected'}</span></div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}

function SettingToggle({ label, description, checked, onChange }) {
  return (
    <div className="setting-row">
      <div className="setting-copy"><strong>{label}</strong><span>{description}</span></div>
      <button
        aria-checked={checked}
        aria-label={label}
        className={`toggle${checked ? ' toggle-on' : ''}`}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span />
      </button>
    </div>
  )
}

export default App
