import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { CurrentUser, UserRole } from '../../shared/types'
import AuthPage from '../../features/auth/pages/AuthPage'
import { getCurrentUser } from '../../services/currentUser'
import SuperAdminWorkspace from '../../features/dashboard/pages/SuperAdminWorkspace'
import OrganizationAdminWorkspace from '../../features/dashboard/pages/OrganizationAdminWorkspace'
import ProjectManagerWorkspace from '../../features/dashboard/pages/ProjectManagerWorkspace'
import SiteEngineerWorkspace from '../../features/dashboard/pages/SiteEngineerWorkspace'
import ContractorWorkspace from '../../features/dashboard/pages/ContractorWorkspace'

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

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/signup" element={<AuthPage />} />
      <Route path="/dashboard" element={<DashboardRedirect />} />
      <Route path="/modules/super-admin" element={<SuperAdminWorkspace />} />
      <Route path="/modules/organization-admin" element={<OrganizationAdminWorkspace />} />
      <Route path="/modules/project-manager" element={<ProjectManagerWorkspace />} />
      <Route path="/modules/site-engineer" element={<SiteEngineerWorkspace />} />
      <Route path="/modules/contractor" element={<ContractorWorkspace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
