import { Navigate, Route, Routes } from 'react-router'
import TopBar from './components/TopBar.jsx'
import GuestRoute from './features/auth/components/GuestRoute.jsx'
import ProtectedRoute from './features/auth/components/ProtectedRoute.jsx'
import LoginPage from './features/auth/LoginPage.jsx'
import RegisterPage from './features/auth/RegisterPage.jsx'
import HomePage from './features/home/HomePage.jsx'
import MfaPage from './features/auth/MfaPage.jsx'
import RoleRoute from './features/auth/components/RoleRoute.jsx'
import StaffPage from './features/admin/StaffPage.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import GuestLayout from './layouts/GuestLayout.jsx'
import AccountPage from './features/account/AccountPage.jsx'
import ChangePasswordPage from './features/account/ChangePasswordPage.jsx'
import CheckLinkPage from './features/links/CheckLinkPage.jsx'

function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route element={<GuestLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/mfa" element={<MfaPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/home" element={<HomePage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/password" element={<ChangePasswordPage />} />
          <Route path="/links/check" element={<CheckLinkPage />} />
          <Route element={<RoleRoute allowedRoles={['admin']} />}>
            <Route path="/admin/staff" element={<StaffPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  )
}

export default App