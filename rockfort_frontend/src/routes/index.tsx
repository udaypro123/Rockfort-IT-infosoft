import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { CurrentUser, UserRole } from '../shared/types'
import AuthPage from '../features/auth/pages/AuthPage'
import { getCurrentUser } from '../components/modules/shared/api/currentUser'
import { superAdminRoutes } from '../components/modules/super-admin/routes'
import { organizationAdminRoutes } from '../components/modules/organization-admin/routes'
import { projectManagerRoutes } from '../components/modules/project-manager/routes'
import { siteEngineerRoutes } from '../components/modules/site-engineer/routes'
import { contractorRoutes } from '../components/modules/contractor/routes'

const rolePaths: Record<UserRole, string> = {
  SUPER_ADMIN: '/modules/super-admin',
  ORGANIZATION_ADMIN: '/modules/organization-admin',
  SUB_ORGANIZATION_ADMIN: '/modules/organization-admin',
  PROJECT_MANAGER: '/modules/project-manager',
  SITE_ENGINEER: '/modules/site-engineer',
  CONTRACTOR: '/modules/contractor',
}

function DashboardRedirect() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [isLoading, setIsLoading] = useState(
    () => Boolean(localStorage.getItem('rockfort_token')),
  )

  useEffect(() => {
    if (!localStorage.getItem('rockfort_token')) return
    let active = true
    void getCurrentUser()
      .then((authenticatedUser) => {
        if (active) setUser(authenticatedUser)
      })
      .catch(() => {
        if (active) localStorage.removeItem('rockfort_token')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  if (!localStorage.getItem('rockfort_token') || (!isLoading && !user)) {
    return <Navigate to="/login" replace />
  }
  if (isLoading) {
    return <main className="grid min-h-screen place-items-center bg-brand-background text-sky-900">Loading workspace…</main>
  }
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={rolePaths[user.role]} replace />
}

const roleRoutes = [
  ...superAdminRoutes,
  ...organizationAdminRoutes,
  ...projectManagerRoutes,
  ...siteEngineerRoutes,
  ...contractorRoutes,
]

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/signup" element={<AuthPage />} />
      <Route path="/dashboard" element={<DashboardRedirect />} />
      {roleRoutes.map((route) => (
        <Route key={route.path} path={route.path} element={route.element} />
      ))}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
