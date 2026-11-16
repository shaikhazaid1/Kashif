import { useEffect, useState } from 'react'

const STORAGE_KEY = 'kashif-sidebar-collapsed'

function readInitialValue() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readInitialValue)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(collapsed))
    } catch {
      // Storage can be blocked (private mode); the sidebar still works without it.
    }
  }, [collapsed])

  const toggle = () => setCollapsed((current) => !current)

  return { collapsed, toggle }
}