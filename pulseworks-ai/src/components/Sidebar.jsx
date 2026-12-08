const navigationItems = [
  { id: 'all', label: 'All tasks', icon: '▦' },
  { id: 'active', label: 'In progress', icon: '◷' },
  { id: 'completed', label: 'Completed', icon: '✓' },
]

function Sidebar({ currentView, isOpen, onViewChange, onCreateTask, taskCount }) {
  return (
    <>
      {isOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => onViewChange(currentView)}
        />
      )}
      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <button
          type="button"
          className="sidebar-create"
          onClick={onCreateTask}
        >
          <span aria-hidden="true">＋</span> Create new task
        </button>

        <p className="sidebar-label">WORKSPACE</p>
        <nav aria-label="Task views">
          {navigationItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${currentView === item.id ? 'nav-item-active' : ''}`}
              onClick={() => onViewChange(item.id)}
              aria-current={currentView === item.id ? 'page' : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'all' && <span className="nav-count">{taskCount}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-tip">
          <span aria-hidden="true">✦</span>
          <strong>Small steps matter</strong>
          <p>Pick one task and make a little progress today.</p>
        </div>

        <div className="sidebar-footer">
          <span className="footer-avatar">PW</span>
          <div>
            <strong>Personal space</strong>
            <span>Free plan</span>
          </div>
          <span className="footer-more" aria-hidden="true">•••</span>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
