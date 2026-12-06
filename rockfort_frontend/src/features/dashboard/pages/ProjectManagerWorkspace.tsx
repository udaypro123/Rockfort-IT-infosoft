import type { UserRole } from '../../../shared/types'
import { getCurrentUser } from '../../../services/currentUser'
import RoleWorkspace from '../../../components/layout/RoleWorkspace'

export default function ProjectManagerWorkspace() {
  const role: UserRole = 'PROJECT_MANAGER'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
