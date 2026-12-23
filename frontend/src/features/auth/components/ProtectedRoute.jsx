import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../AuthContext.jsx'

const CHANGE_PASSWORD_PATH = '/account/password'

function ProtectedRoute() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <p className="page-status" role="status">Loading…</p>
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  // Staff with a temporary password can only open the change-password page
  if (user.must_change_password && location.pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace />
  }

  return <Outlet />
}

export default ProtectedRoute