import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import type { CurrentUser, UserRole } from '../../../../shared/types'
import WorkspacePage from '../../../../features/workspace/pages/WorkspacePage'

interface RoleWorkspaceProps {
  expectedRole: UserRole | UserRole[]
  loadUser: () => Promise<CurrentUser>
}

const rolePaths: Record<UserRole, string> = {
  SUPER_ADMIN: '/modules/super-admin',
  ORGANIZATION_ADMIN: '/modules/organization-admin',
  SUB_ORGANIZATION_ADMIN: '/modules/organization-admin',
  PROJECT_MANAGER: '/modules/project-manager',
  SITE_ENGINEER: '/modules/site-engineer',
  CONTRACTOR: '/modules/contractor',
}

export default function RoleWorkspace({
  expectedRole,
  loadUser,
}: RoleWorkspaceProps) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [isLoading, setIsLoading] = useState(
    () => Boolean(localStorage.getItem('rockfort_token')),
  )
  const [isUnauthorized, setIsUnauthorized] = useState(false)

  useEffect(() => {
    if (!localStorage.getItem('rockfort_token')) return
    let active = true

    void loadUser()
      .then((authenticatedUser) => {
        if (active) setUser(authenticatedUser)
      })
      .catch(() => {
        if (active) {
          localStorage.removeItem('rockfort_token')
          setIsUnauthorized(true)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [loadUser])

  if (!localStorage.getItem('rockfort_token') || isUnauthorized) {
    return <Navigate to="/login" replace />
  }
  if (isLoading) {
    return <main className="grid min-h-screen place-items-center bg-brand-background text-sky-900">Loading workspace…</main>
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  const allowedRoles = Array.isArray(expectedRole) ? expectedRole : [expectedRole]
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={rolePaths[user.role]} replace />
  }

  return <WorkspacePage initialUser={user} />
}
