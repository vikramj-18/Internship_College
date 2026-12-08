function Navbar({ appName, searchText, onSearchChange, onMenuClick, userEmail, onLogout }) {
  return (
    <header className="topbar">
      <div className="brand">
        <button
          type="button"
          className="menu-button"
          onClick={onMenuClick}
          aria-label="Toggle navigation menu"
        >
          ☰
        </button>
        <span className="brand-mark" aria-hidden="true">P</span>
        <span className="brand-name">{appName}</span>
      </div>

      <label className="search-box">
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          placeholder="Search tasks..."
          value={searchText}
          onChange={(event) => onSearchChange(event.target.value)}
          aria-label="Search tasks"
        />
        <kbd>/</kbd>
      </label>

      <div className="profile">
        <span className="profile-status" aria-hidden="true" />
        <span className="profile-avatar">PW</span>
        <span className="profile-name">{userEmail}</span>
        <button type="button" className="logout-button" onClick={onLogout}>Log out</button>
      </div>
    </header>
  )
}

export default Navbar
