import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import {
  createTask,
  deleteFile,
  deleteTask,
  getActivity,
  getAdminUsers,
  getChatMessages,
  getCurrentUser,
  getFiles,
  getTasks,
  login,
  logout,
  register,
  summarizeTasks,
  updateFile,
  updateTask,
  updateUserRole,
  uploadFile,
} from '../frontend/api.js'
import './App.css'

const SETTINGS_KEY = 'pulseworks-preferences'
const ROUTES = ['tasks', 'activity', 'analytics', 'files', 'admin', 'settings']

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

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function mergeRecords(current, incoming, newestFirst = true) {
  const records = new Map(current.map((record) => [record.id, record]))
  incoming.forEach((record) => records.set(record.id, record))
  const sorted = [...records.values()].sort(
    (first, second) => new Date(first.createdAt) - new Date(second.createdAt),
  )
  return (newestFirst ? sorted.reverse() : sorted).slice(newestFirst ? 0 : -100, newestFirst ? 100 : undefined)
}

function formatTimestamp(value) {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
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
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /><path d="M19 12h2" /></>,
    files: <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10l2 2h6.5A1.5 1.5 0 0 1 20 7.5v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-12Z" /><path d="M4 9h16" /></>,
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
  const [authStatus, setAuthStatus] = useState('checking')
  const [authUser, setAuthUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [adminBootstrapToken, setAdminBootstrapToken] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [tasks, setTasks] = useState([])
  const [files, setFiles] = useState([])
  const [adminUsers, setAdminUsers] = useState([])
  const [activityItems, setActivityItems] = useState([])
  const [chatMessages, setChatMessages] = useState([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activityError, setActivityError] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState('')
  const [chatDraft, setChatDraft] = useState('')
  const [chatSending, setChatSending] = useState(false)
  const [socketStatus, setSocketStatus] = useState('connecting')
  const [connectedCount, setConnectedCount] = useState(0)
  const [unreadActivities, setUnreadActivities] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filesLoading, setFilesLoading] = useState(false)
  const [adminUsersLoading, setAdminUsersLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [filesLoadError, setFilesLoadError] = useState('')
  const [adminUsersError, setAdminUsersError] = useState('')
  const [actionError, setActionError] = useState('')
  const [fileActionError, setFileActionError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [filesRefreshKey, setFilesRefreshKey] = useState(0)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [savingTask, setSavingTask] = useState(false)
  const [taskSummary, setTaskSummary] = useState(null)
  const [summarizingTasks, setSummarizingTasks] = useState(false)
  const [taskSummaryError, setTaskSummaryError] = useState('')
  const [uploadingFile, setUploadingFile] = useState(false)
  const [editingFileId, setEditingFileId] = useState('')
  const [editingFileName, setEditingFileName] = useState('')
  const [editingFileDescription, setEditingFileDescription] = useState('')
  const [settings, setSettings] = useState(readSettings)
  const [settingsMessage, setSettingsMessage] = useState('')
  const socketRef = useRef(null)
  const chatListRef = useRef(null)
  const activeRouteRef = useRef(route)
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
    activeRouteRef.current = route
  }, [route])

  useEffect(() => {
    let active = true
    getCurrentUser()
      .then(({ user }) => {
        if (!active) return
        setAuthUser(user)
        setSocketStatus('connecting')
        setAuthStatus('authenticated')
      })
      .catch((error) => {
        if (!active) return
        setAuthStatus('unauthenticated')
        if (error.status !== 401) {
          console.error('Could not check the current session.', error)
          setAuthError('Could not connect to the authentication service. Check the API and try again.')
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined

    const socket = io({ withCredentials: true })
    socketRef.current = socket

    socket.on('connect', () => setSocketStatus('connected'))
    socket.on('disconnect', () => setSocketStatus('disconnected'))
    socket.on('connect_error', (error) => {
      console.error('Could not connect to live workspace updates.', error)
      setSocketStatus('disconnected')
    })
    socket.on('activity:new', (activity) => {
      if (!activity || typeof activity.id !== 'string') return
      setActivityItems((current) => mergeRecords(current, [activity]))
      if (activeRouteRef.current !== 'activity') {
        setUnreadActivities((current) => Math.min(current + 1, 99))
      }
    })
    socket.on('chat:new', (message) => {
      if (!message || typeof message.id !== 'string') return
      setChatMessages((current) => mergeRecords(current, [message], false))
      if (activeRouteRef.current !== 'activity') {
        setUnreadActivities((current) => Math.min(current + 1, 99))
      }
    })
    socket.on('workspace:presence', (presence) => {
      if (Number.isInteger(presence?.connected) && presence.connected >= 0) {
        setConnectedCount(presence.connected)
      }
    })

    return () => {
      socket.removeAllListeners()
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [authStatus])

  useEffect(() => {
    if (authStatus !== 'authenticated' || route !== 'activity') return undefined
    const controller = new AbortController()

    async function fetchActivity() {
      setActivityLoading(true)
      setActivityError('')
      try {
        const data = await getActivity({ signal: controller.signal })
        if (!Array.isArray(data)) throw new Error('Activity service returned an unexpected response shape.')
        setActivityItems((current) => mergeRecords(current, data))
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Could not load workspace activity.', error)
          setActivityError('Workspace activity could not be loaded. Check your connection and try again.')
        }
      } finally {
        if (!controller.signal.aborted) setActivityLoading(false)
      }
    }

    async function fetchChatMessages() {
      setChatLoading(true)
      setChatError('')
      try {
        const data = await getChatMessages({ signal: controller.signal })
        if (!Array.isArray(data)) throw new Error('Chat service returned an unexpected response shape.')
        setChatMessages((current) => mergeRecords(current, data, false))
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Could not load workspace chat history.', error)
          setChatError('Chat history could not be loaded. Check your connection and try again.')
        }
      } finally {
        if (!controller.signal.aborted) setChatLoading(false)
      }
    }

    fetchActivity()
    fetchChatMessages()
    return () => controller.abort()
  }, [authStatus, route])

  useEffect(() => {
    if (route === 'activity' && chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight
    }
  }, [chatMessages, route])

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined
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
  }, [authStatus, refreshKey])

  useEffect(() => {
    if (authStatus !== 'authenticated' || route !== 'files') return undefined

    const controller = new AbortController()
    async function fetchFiles() {
      setFilesLoading(true)
      setFilesLoadError('')
      try {
        const data = await getFiles({ signal: controller.signal })
        if (!Array.isArray(data)) {
          throw new Error('File service returned an unexpected response shape.')
        }
        setFiles(data)
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Could not load files from the API.', error)
          setFilesLoadError('Files could not be loaded. Check your connection and try again.')
        }
      } finally {
        if (!controller.signal.aborted) setFilesLoading(false)
      }
    }

    fetchFiles()
    return () => controller.abort()
  }, [authStatus, filesRefreshKey, route])

  useEffect(() => {
    if (authStatus !== 'authenticated' || authUser?.role !== 'admin' || route !== 'admin') return undefined
    let active = true

    Promise.resolve()
      .then(() => {
        if (!active) return null
        setAdminUsersLoading(true)
        setAdminUsersError('')
        return getAdminUsers()
      })
      .then((users) => {
        if (active && users) setAdminUsers(users)
      })
      .catch((error) => {
        if (!active) return
        console.error('Could not load user accounts.', error)
        setAdminUsersError(error.message || 'User accounts could not be loaded.')
      })
      .finally(() => {
        if (active) setAdminUsersLoading(false)
      })

    return () => {
      active = false
    }
  }, [authStatus, authUser?.role, route])

  useEffect(() => {
    if (authStatus === 'authenticated' && authUser?.role !== 'admin' && route === 'admin') {
      window.location.hash = '#tasks'
    }
  }, [authStatus, authUser, route])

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
    setTaskSummary(null)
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
    setTaskSummary(null)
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
    setTaskSummary(null)
    try {
      await deleteTask(taskId)
      setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId))
    } catch (error) {
      console.error('Could not delete task.', error)
      setActionError('That task could not be deleted. Please try again.')
    }
  }

  async function handleSummarizeTasks() {
    setSummarizingTasks(true)
    setTaskSummaryError('')
    try {
      setTaskSummary(await summarizeTasks())
    } catch (error) {
      setTaskSummaryError(error.message || 'Tasks could not be summarized. Please try again.')
    } finally {
      setSummarizingTasks(false)
    }
  }

  function handleSendChatMessage(event) {
    event.preventDefault()
    const text = chatDraft.trim()
    const socket = socketRef.current
    if (!text) return
    if (!socket?.connected) {
      setChatError('Live chat is not connected. Wait for the connection and try again.')
      return
    }

    setChatSending(true)
    setChatError('')
    socket.timeout(10_000).emit('chat:send', { text }, (timeoutError, result) => {
      setChatSending(false)
      if (timeoutError) {
        setChatError('The message could not be sent because the live connection timed out.')
        return
      }
      if (result?.error) {
        setChatError(result.error)
        return
      }
      if (!result?.message) {
        setChatError('Chat service returned an unexpected response.')
        return
      }

      setChatMessages((current) => mergeRecords(current, [result.message], false))
      setChatDraft('')
    })
  }

  async function handleFileUpload(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)

    setUploadingFile(true)
    setFileActionError('')
    try {
      const file = await uploadFile(formData)
      setFiles((currentFiles) => [file, ...currentFiles])
      form.reset()
    } catch (error) {
      console.error('Could not upload file.', error)
      setFileActionError(error.message || 'That file could not be uploaded. Please try again.')
    } finally {
      setUploadingFile(false)
    }
  }

  function startEditingFile(file) {
    setEditingFileId(file.id)
    setEditingFileName(file.name)
    setEditingFileDescription(file.description ?? '')
    setFileActionError('')
  }

  async function handleUpdateFile(event, fileId) {
    event.preventDefault()
    setFileActionError('')
    try {
      const updatedFile = await updateFile(fileId, {
        name: editingFileName,
        description: editingFileDescription,
      })
      setFiles((currentFiles) =>
        currentFiles.map((file) => file.id === fileId ? updatedFile : file),
      )
      setEditingFileId('')
    } catch (error) {
      console.error('Could not update file details.', error)
      setFileActionError(error.message || 'File details could not be updated. Please try again.')
    }
  }

  async function handleDeleteFile(file) {
    if (!window.confirm(`Permanently delete "${file.name}" from Cloudinary and this workspace?`)) return
    setFileActionError('')
    try {
      await deleteFile(file.id)
      setFiles((currentFiles) => currentFiles.filter((currentFile) => currentFile.id !== file.id))
    } catch (error) {
      console.error('Could not delete file.', error)
      setFileActionError(error.message || 'That file could not be deleted. Please try again.')
    }
  }

  async function handleAuthentication(event) {
    event.preventDefault()
    setAuthBusy(true)
    setAuthError('')
    try {
      const action = authMode === 'register' ? register : login
      const { user } = await action({
        email: authEmail,
        password: authPassword,
        ...(authMode === 'register' && adminBootstrapToken && { adminBootstrapToken }),
      })
      setTaskSummary(null)
      setTaskSummaryError('')
      setAuthUser(user)
      setAuthStatus('authenticated')
      setAuthPassword('')
      setAdminBootstrapToken('')
    } catch (error) {
      console.error(`Could not ${authMode === 'register' ? 'register' : 'sign in'}.`, error)
      setAuthError(error.message || 'Authentication failed. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function handleSignOut() {
    setAuthError('')
    try {
      await logout()
      setAuthUser(null)
      setTasks([])
      setTaskSummary(null)
      setTaskSummaryError('')
      setFiles([])
      setAdminUsers([])
      setActivityItems([])
      setChatMessages([])
      setUnreadActivities(0)
      setSocketStatus('disconnected')
      setAuthStatus('unauthenticated')
      setAuthMode('login')
      setAuthPassword('')
      setAdminBootstrapToken('')
    } catch (error) {
      console.error('Could not sign out.', error)
      setAuthError(error.message || 'Could not sign out. Please try again.')
    }
  }

  async function handleRoleChange(userId, role) {
    setAdminUsersError('')
    try {
      const { user } = await updateUserRole(userId, role)
      setAdminUsers((currentUsers) =>
        currentUsers.map((currentUser) => currentUser.id === userId ? { ...currentUser, ...user } : currentUser),
      )
      if (userId === authUser.id) setAuthUser(user)
    } catch (error) {
      console.error('Could not change user role.', error)
      setAdminUsersError(error.message || 'User role could not be changed.')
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
    activity: ['Activity', 'Follow workspace updates and talk with your team.'],
    analytics: ['Analytics', 'A clearer view of your team’s momentum.'],
    files: ['Files', 'Upload, organize, and share your workspace files.'],
    admin: ['Admin', 'Manage user roles and workspace access.'],
    settings: ['Settings', 'Make PulseWorks feel like your workspace.'],
  }

  if (authStatus !== 'authenticated') {
    return (
      <AuthScreen
        busy={authBusy}
        email={authEmail}
        error={authError}
        mode={authMode}
        onEmailChange={setAuthEmail}
        onModeChange={(mode) => {
          setAuthMode(mode)
          setAuthError('')
          setAdminBootstrapToken('')
        }}
        onPasswordChange={setAuthPassword}
        onBootstrapTokenChange={setAdminBootstrapToken}
        bootstrapToken={adminBootstrapToken}
        password={authPassword}
        onSubmit={handleAuthentication}
        password={authPassword}
        status={authStatus}
      />
    )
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
          {ROUTES.filter((item) => item !== 'admin' || authUser.role === 'admin').map((item) => (
            <a
              aria-current={route === item ? 'page' : undefined}
              className={`sidebar-link${route === item ? ' selected' : ''}`}
              href={`#${item}`}
              key={item}
              onClick={() => {
                if (item === 'activity') setUnreadActivities(0)
              }}
            >
              <Icon name={item} size={19} />
              <span>{item.charAt(0).toUpperCase() + item.slice(1)}</span>
              {item === 'tasks' && <span className="nav-count">{tasks.length || '—'}</span>}
              {item === 'activity' && unreadActivities > 0 && <span className="nav-count">{unreadActivities > 9 ? '9+' : unreadActivities}</span>}
              {item === 'files' && files.length > 0 && <span className="nav-count">{files.length}</span>}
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
          <div className="profile-avatar">{authUser.email.slice(0, 2).toUpperCase()}</div>
          <div className="profile-copy">
            <strong>{authUser.email}</strong>
            <span>{authUser.role === 'admin' ? 'Administrator' : 'Member'}</span>
          </div>
          <button aria-label="Sign out" className="profile-menu-button" onClick={handleSignOut} type="button">Sign out</button>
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
            <button
              aria-label={unreadActivities ? `Notifications, ${unreadActivities} unread messages and updates` : 'Notifications'}
              className="icon-button notification-button"
              onClick={() => {
                setUnreadActivities(0)
                window.location.hash = '#activity'
              }}
              type="button"
            >
              <Icon name="bell" size={19} />
              {unreadActivities > 0 && <span>{unreadActivities > 9 ? '9+' : unreadActivities}</span>}
            </button>
            <div className="topbar-avatar">{authUser.email.slice(0, 2).toUpperCase()}</div>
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

          {route === 'activity' && (
            <section className="activity-layout" aria-label="Workspace activity and chat">
              <article className="activity-panel">
                <div className="activity-panel-heading">
                  <div>
                    <h2>Workspace activity</h2>
                    <p>Recent changes from your team, delivered live.</p>
                  </div>
                  <span className={`live-status${socketStatus === 'connected' ? ' is-connected' : ''}`}>
                    <i />
                    {socketStatus === 'connected' ? 'Live' : socketStatus === 'connecting' ? 'Connecting' : 'Offline'}
                  </span>
                </div>
                {activityError && <p className="activity-error" role="alert">{activityError}</p>}
                {activityLoading && activityItems.length === 0 ? (
                  <div className="activity-empty" aria-live="polite"><span className="spinner" /><p>Loading activity...</p></div>
                ) : activityItems.length === 0 ? (
                  <div className="activity-empty"><span className="activity-empty-icon"><Icon name="activity" size={20} /></span><p>No workspace activity yet.</p><span>Task and file changes will show up here.</span></div>
                ) : (
                  <ol className="activity-list">
                    {activityItems.map((activity) => (
                      <li className="activity-item" key={activity.id}>
                        <span className={`activity-marker activity-${activity.type.split('.')[0]}`}><Icon name={activity.type.startsWith('task') ? 'tasks' : activity.type.startsWith('file') ? 'files' : 'users'} size={16} /></span>
                        <div className="activity-item-copy">
                          <p><strong>{activity.actor.email}</strong> {activity.message}</p>
                          <time dateTime={activity.createdAt}>{formatTimestamp(activity.createdAt)}</time>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </article>

              <article className="chat-panel">
                <div className="activity-panel-heading chat-panel-heading">
                  <div>
                    <h2>Workspace chat</h2>
                    <p>Messages are visible to signed-in workspace members.</p>
                  </div>
                  <span className="chat-presence"><i /> {connectedCount} connected</span>
                </div>
                {chatError && <p className="activity-error" role="alert">{chatError}</p>}
                <ol className="chat-message-list" aria-label="Chat messages" aria-live="polite" ref={chatListRef}>
                  {chatLoading && chatMessages.length === 0 ? (
                    <li className="chat-empty">Loading chat history...</li>
                  ) : chatMessages.length === 0 ? (
                    <li className="chat-empty">No messages yet. Start the conversation.</li>
                  ) : chatMessages.map((message) => (
                    <li className={`chat-message${message.sender.id === authUser.id ? ' is-own-message' : ''}`} key={message.id}>
                      <div className="chat-message-meta">
                        <strong>{message.sender.id === authUser.id ? 'You' : message.sender.email}</strong>
                        <time dateTime={message.createdAt}>{formatTimestamp(message.createdAt)}</time>
                      </div>
                      <p>{message.text}</p>
                    </li>
                  ))}
                </ol>
                <form className="chat-compose-form" onSubmit={handleSendChatMessage}>
                  <label className="visually-hidden" htmlFor="chat-message">Message your workspace</label>
                  <textarea
                    id="chat-message"
                    maxLength={1000}
                    onChange={(event) => setChatDraft(event.target.value)}
                    placeholder="Write a message..."
                    rows={2}
                    value={chatDraft}
                  />
                  <div className="chat-compose-footer">
                    <span>{chatDraft.length}/1000</span>
                    <button className="primary-button" disabled={!chatDraft.trim() || chatSending || socketStatus !== 'connected'} type="submit">
                      {chatSending ? 'Sending...' : 'Send message'}
                    </button>
                  </div>
                </form>
              </article>
            </section>
          )}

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

              <section className="ai-summary-panel" aria-labelledby="ai-summary-title">
                <div className="ai-summary-heading">
                  <span className="stat-icon purple"><Icon name="sparkles" size={18} /></span>
                  <div>
                    <h2 id="ai-summary-title">AI task summary</h2>
                    <p>A quick snapshot of progress and outstanding work.</p>
                  </div>
                  <button
                    className="primary-button"
                    disabled={summarizingTasks || loading || tasks.length === 0}
                    onClick={handleSummarizeTasks}
                    type="button"
                  >
                    <Icon name="sparkles" size={15} />
                    {summarizingTasks ? 'Summarizing...' : 'Summarize tasks'}
                  </button>
                </div>
                {taskSummaryError && <p className="ai-summary-error" role="alert">{taskSummaryError}</p>}
                {summarizingTasks && (
                  <p className="ai-summary-status" aria-live="polite">Reviewing your tasks...</p>
                )}
                {taskSummary && (
                  <div className="ai-summary-result" aria-live="polite">
                    <p>{taskSummary.summary}</p>
                    <span>
                      Based on {taskSummary.taskCount} {taskSummary.taskCount === 1 ? 'task' : 'tasks'}
                      {taskSummary.truncated ? ' (latest tasks)' : ''}
                    </span>
                  </div>
                )}
                <p className="ai-summary-disclosure">Task titles are sent to the AI provider configured by your workspace.</p>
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

          {route === 'files' && (
            <section className="files-layout">
              <section className="file-upload-panel" aria-labelledby="file-upload-title">
                <div className="panel-heading">
                  <div>
                    <div className="panel-title-row"><h2 id="file-upload-title">Upload a file</h2></div>
                    <p>Files are securely uploaded to Cloudinary and linked from your workspace.</p>
                  </div>
                  <span className="chart-period">MAX 10 MB</span>
                </div>
                <form className="file-upload-form" onSubmit={handleFileUpload}>
                  <label className="file-picker">
                    <span>Choose a file</span>
                    <input aria-label="Choose a file to upload" name="file" required type="file" />
                  </label>
                  <label className="file-field">
                    <span>Display name <small>Optional</small></span>
                    <input maxLength={200} name="name" placeholder="Use the original filename" />
                  </label>
                  <label className="file-field">
                    <span>Description <small>Optional</small></span>
                    <input maxLength={500} name="description" placeholder="Add a short description" />
                  </label>
                  <button className="primary-button" disabled={uploadingFile} type="submit">
                    <Icon name="plus" size={15} /> {uploadingFile ? 'Uploading...' : 'Upload file'}
                  </button>
                </form>
                <p className="file-storage-note">Cloudinary credentials must be configured on the server. Maximum upload size is 10 MB.</p>
              </section>

              <section className="files-panel" aria-labelledby="files-list-title">
                <div className="panel-heading">
                  <div>
                    <div className="panel-title-row"><h2 id="files-list-title">Workspace files</h2><span className="task-total">{filesLoading ? '...' : files.length}</span></div>
                    <p>Open a file, edit its details, or remove it from Cloudinary and MongoDB.</p>
                  </div>
                </div>
                {fileActionError && <p className="task-action-error" role="alert">{fileActionError}</p>}
                {filesLoading && <div className="task-state" aria-live="polite"><span className="spinner" /><p>Loading your files...</p></div>}
                {!filesLoading && filesLoadError && (
                  <div className="task-state error-state" role="alert">
                    <span className="state-symbol">!</span>
                    <p>{filesLoadError}</p>
                    <button className="text-button" onClick={() => setFilesRefreshKey((key) => key + 1)} type="button">Try again</button>
                  </div>
                )}
                {!filesLoading && !filesLoadError && files.length === 0 && (
                  <div className="task-state">
                    <span className="state-symbol"><Icon name="files" size={19} /></span>
                    <p>No files yet. Upload one to get started.</p>
                  </div>
                )}
                {!filesLoading && !filesLoadError && files.length > 0 && (
                  <ul className="file-list">
                    {files.map((file) => (
                      <li className="file-row" key={file.id}>
                        {editingFileId === file.id ? (
                          <form className="file-edit-form" onSubmit={(event) => handleUpdateFile(event, file.id)}>
                            <label className="file-field">
                              <span>Display name</span>
                              <input autoFocus maxLength={200} onChange={(event) => setEditingFileName(event.target.value)} required value={editingFileName} />
                            </label>
                            <label className="file-field">
                              <span>Description</span>
                              <input maxLength={500} onChange={(event) => setEditingFileDescription(event.target.value)} value={editingFileDescription} />
                            </label>
                            <div className="file-row-actions">
                              <button className="primary-button" type="submit">Save</button>
                              <button className="secondary-button" onClick={() => setEditingFileId('')} type="button">Cancel</button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <span className="file-type-icon"><Icon name="files" size={18} /></span>
                            <div className="file-copy">
                              <a href={file.url} rel="noreferrer" target="_blank">{file.name}</a>
                              <span>{file.originalName} · {formatFileSize(file.bytes)} · {file.mimeType}</span>
                              {file.description && <p>{file.description}</p>}
                            </div>
                            <div className="file-row-actions">
                              <button className="secondary-button" onClick={() => startEditingFile(file)} type="button">Edit</button>
                              <button className="file-delete-button" onClick={() => handleDeleteFile(file)} type="button">Delete</button>
                            </div>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="panel-footer">
                  <span>{filesLoading ? 'Loading files' : `${files.length} ${files.length === 1 ? 'file' : 'files'} in workspace`}</span>
                  <span>Stored in Cloudinary</span>
                </div>
              </section>
            </section>
          )}

          {route === 'admin' && authUser.role === 'admin' && (
            <section className="settings-section admin-users-panel" aria-labelledby="admin-users-title">
              <div className="settings-section-heading">
                <h2 id="admin-users-title">User accounts</h2>
                <p>Admins can access all workspace tasks and files. Members can access only their own.</p>
              </div>
              {adminUsersError && <p className="task-action-error" role="alert">{adminUsersError}</p>}
              {adminUsersLoading ? (
                <div className="task-state" aria-live="polite"><span className="spinner" /><p>Loading accounts...</p></div>
              ) : (
                <ul className="admin-user-list">
                  {adminUsers.map((user) => (
                    <li className="admin-user-row" key={user.id}>
                      <div className="admin-user-avatar">{user.email.slice(0, 2).toUpperCase()}</div>
                      <div className="admin-user-copy">
                        <strong>{user.email}</strong>
                        <span>{user.id === authUser.id ? 'You' : 'Account'} · joined {new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(user.createdAt))}</span>
                      </div>
                      <label className="admin-role-select">
                        <span className="visually-hidden">Role for {user.email}</span>
                        <select
                          disabled={user.id === authUser.id && user.role === 'admin'}
                          onChange={(event) => handleRoleChange(user.id, event.target.value)}
                          value={user.role}
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </section>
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
                <div className="settings-avatar">{authUser.email.slice(0, 2).toUpperCase()}</div>
                <div><h2>{authUser.email}</h2><p>Your private PulseWorks account</p></div>
                <button className="secondary-button" onClick={handleSignOut} type="button">Sign out</button>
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
                <div className="api-row"><span className={`api-status-dot${loadError ? ' api-status-error' : ''}`} /><div><strong>Express API + MongoDB</strong><span>Your tasks and file records are scoped to this account</span></div><span className={`connected-label${loadError ? ' connection-error' : ''}`}>{loading ? 'Checking' : loadError ? 'Unavailable' : 'Connected'}</span></div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}

function AuthScreen({
  busy,
  bootstrapToken,
  email,
  error,
  mode,
  onBootstrapTokenChange,
  onEmailChange,
  onModeChange,
  onPasswordChange,
  onSubmit,
  password,
  status,
}) {
  const isRegistering = mode === 'register'

  return (
    <main className="auth-page">
      <section aria-labelledby="auth-title" className="auth-card">
        <a className="brand auth-brand" href="#tasks" aria-label="PulseWorks home">
          <span className="brand-icon"><Icon name="sparkles" size={19} /></span>
          <span className="brand-name">pulse<span>works</span><small>AI</small></span>
        </a>
        {status === 'checking' ? (
          <div className="auth-checking" aria-live="polite">
            <span className="spinner" />
            <p>Checking your session...</p>
          </div>
        ) : (
          <>
            <h1 id="auth-title">{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
            <p className="auth-subtitle">
              {isRegistering
                ? 'Sign up to create your private workspace.'
                : 'Sign in to continue to your workspace.'}
            </p>
            <form className="auth-form" onSubmit={onSubmit}>
              <label>
                Email address
                <input
                  autoComplete="email"
                  autoFocus
                  maxLength={254}
                  onChange={(event) => onEmailChange(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </label>
              <label>
                Password
                <input
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  maxLength={72}
                  minLength={8}
                  onChange={(event) => onPasswordChange(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
                {isRegistering && <span className="auth-field-hint">Use at least 8 characters.</span>}
              </label>
              {isRegistering && (
                <label>
                  Admin bootstrap token
                  <input
                    autoComplete="off"
                    maxLength={256}
                    onChange={(event) => onBootstrapTokenChange(event.target.value)}
                    value={bootstrapToken}
                  />
                  <span className="auth-field-hint">Only required for the configured admin account.</span>
                </label>
              )}
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="primary-button auth-submit" disabled={busy} type="submit">
                {busy ? 'Please wait...' : isRegistering ? 'Create account' : 'Sign in'}
              </button>
            </form>
            <p className="auth-switch">
              {isRegistering ? 'Already have an account?' : 'New to PulseWorks?'}
              {' '}
              <button onClick={() => onModeChange(isRegistering ? 'login' : 'register')} type="button">
                {isRegistering ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </>
        )}
      </section>
    </main>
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
