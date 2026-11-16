import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../AuthContext.jsx'

function RoleRoute({ allowedRoles }) {
  const { user } = useAuth()

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/home" replace />
  }

  return <Outlet />
}

export default RoleRoute