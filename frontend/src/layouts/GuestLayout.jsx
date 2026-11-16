import { Outlet } from 'react-router'
import TopBar from '../components/TopBar.jsx'

function GuestLayout() {
  return (
    <>
      <TopBar />
      <Outlet />
    </>
  )
}

export default GuestLayout