import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Icon from '../../../components/Icon.jsx'
import { listNotifications, markAllRead, markRead } from '../notificationsApi.js'
import '../notifications.css'

const CHECK_EVERY_MS = 15000

function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value)) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.floor(hours / 24)} d ago`
}

function NotificationBell() {
  const [data, setData] = useState({ unread: 0, items: [] })
  const [isOpen, setIsOpen] = useState(false)
  const boxRef = useRef(null)
  const navigate = useNavigate()

  // Ask the server for new notifications every 15 seconds
  useEffect(() => {
    let isActive = true
    function load() {
      if (document.hidden) return // the tab is in the background, skip this round
      listNotifications()
        .then((result) => isActive && setData(result))
        .catch(() => {})
    }
    load()
    const timer = setInterval(load, CHECK_EVERY_MS)
    return () => {
      isActive = false
      clearInterval(timer)
    }
  }, [])

  // Close the list when clicking outside it or pressing Escape
  useEffect(() => {
    if (!isOpen) return
    function handleClick(event) {
      if (boxRef.current && !boxRef.current.contains(event.target)) setIsOpen(false)
    }
    function handleKey(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  async function openItem(item) {
    setIsOpen(false)
    if (!item.is_read) setData(await markRead(item.id))
    if (item.link.startsWith('/')) navigate(item.link) // only pages inside Kashif
  }

  async function readAll() {
    setData(await markAllRead())
  }

  return (
    <div className="notif" ref={boxRef}>
      <button
        type="button"
        className="app-bar__icon-button notif__button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={`Notifications, ${data.unread} unread`}
        aria-expanded={isOpen}
      >
        <Icon name="bell" />
        {data.unread > 0 && (
          <span className="notif__count">{data.unread > 9 ? '9+' : data.unread}</span>
        )}
      </button>

      {isOpen && (
        <div className="notif__panel">
          <div className="notif__header">
            <span className="notif__heading">Notifications</span>
            {data.unread > 0 && (
              <button type="button" className="notif__read-all" onClick={readAll}>
                Mark all as read
              </button>
            )}
          </div>

          {data.items.length === 0 ? (
            <p className="notif__empty">No notifications yet.</p>
          ) : (
            <ul className="notif__list">
              {data.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`notif__item ${item.is_read ? '' : 'notif__item--unread'}`}
                    onClick={() => openItem(item)}
                  >
                    <span className="notif__title">{item.title}</span>
                    <span className="notif__time">{timeAgo(item.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default NotificationBell