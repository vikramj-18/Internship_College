import { useEffect, useState } from 'react'

function getGreeting(hour) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function getPlatformName() {
  const platform = navigator.userAgentData?.platform || navigator.platform || 'your device'
  if (/win/i.test(platform)) return 'Windows'
  if (/mac/i.test(platform)) return 'Mac'
  if (/linux/i.test(platform)) return 'Linux'
  if (/android/i.test(platform)) return 'Android'
  if (/iphone|ipad/i.test(platform)) return 'iOS'
  return platform
}

function SystemBanner() {
  const [currentTime, setCurrentTime] = useState(() => new Date())
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const platformName = getPlatformName()

  useEffect(() => {
    const updateTime = () => setCurrentTime(new Date())
    const setOnline = () => setIsOnline(true)
    const setOffline = () => setIsOnline(false)
    const timerId = window.setInterval(updateTime, 60_000)

    window.addEventListener('online', setOnline)
    window.addEventListener('offline', setOffline)

    return () => {
      window.clearInterval(timerId)
      window.removeEventListener('online', setOnline)
      window.removeEventListener('offline', setOffline)
    }
  }, [])

  const formattedDate = currentTime.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })

  return (
    <div className="system-banner" role="status">
      <div className="system-greeting">
        <span className="system-sparkle" aria-hidden="true">✦</span>
        <span>{getGreeting(currentTime.getHours())}! Your workspace is ready.</span>
      </div>
      <div className="system-details">
        <span>{formattedDate}</span>
        <span className="system-divider" aria-hidden="true" />
        <span>{platformName}</span>
        <span className={`connection-dot ${isOnline ? '' : 'connection-offline'}`} />
        <span>{isOnline ? 'Online' : 'Offline'}</span>
      </div>
    </div>
  )
}

export default SystemBanner
