import { Navigate, Route, Routes } from 'react-router'
import TopBar from './components/TopBar.jsx'
import GuestRoute from './features/auth/components/GuestRoute.jsx'
import ProtectedRoute from './features/auth/components/ProtectedRoute.jsx'
import RoleRoute from './features/auth/components/RoleRoute.jsx'
import LoginPage from './features/auth/LoginPage.jsx'
import RegisterPage from './features/auth/RegisterPage.jsx'
import MfaPage from './features/auth/MfaPage.jsx'
import HomePage from './features/home/HomePage.jsx'
import AccountPage from './features/account/AccountPage.jsx'
import ChangePasswordPage from './features/account/ChangePasswordPage.jsx'
import StaffPage from './features/admin/StaffPage.jsx'
import CheckLinkPage from './features/links/CheckLinkPage.jsx'
import ReportFraudPage from './features/reports/ReportFraudPage.jsx'
import MyReportsPage from './features/reports/MyReportsPage.jsx'
import StaffReportsPage from './features/reports/StaffReportsPage.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import GuestLayout from './layouts/GuestLayout.jsx'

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
          {/* Everyone who is signed in */}
          <Route path="/home" element={<HomePage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/password" element={<ChangePasswordPage />} />
          <Route path="/links/check" element={<CheckLinkPage />} />

          {/* Citizens only */}
          <Route element={<RoleRoute allowedRoles={['citizen']} />}>
            <Route path="/reports/new" element={<ReportFraudPage />} />
            <Route path="/reports/mine" element={<MyReportsPage />} />
          </Route>

          {/* Employees and admins */}
          <Route element={<RoleRoute allowedRoles={['employee', 'admin']} />}>
            <Route path="/staff/reports" element={<StaffReportsPage />} />
          </Route>

          {/* Admins only */}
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