import { Outlet } from 'react-router'
import Sidebar from '../components/Sidebar.jsx'
import AppBar from '../components/AppBar.jsx'
import { useSidebarCollapsed } from '../hooks/useSidebarCollapsed.js'

function AppLayout() {
  const { collapsed, toggle } = useSidebarCollapsed()

  return (
    <div className={`app-layout${collapsed ? ' app-layout--collapsed' : ''}`}>
      <Sidebar collapsed={collapsed} />
      <div className="app-layout__body">
        <AppBar collapsed={collapsed} onToggleSidebar={toggle} />
        <main className="app-layout__main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppLayout