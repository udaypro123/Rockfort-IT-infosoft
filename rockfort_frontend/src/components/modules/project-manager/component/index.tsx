import type { UserRole } from '../../../../shared/types'
import { getCurrentUser } from '../api'
import RoleWorkspace from '../../shared/component/RoleWorkspace'

export default function ProjectManagerWorkspace() {
  const role: UserRole = 'PROJECT_MANAGER'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
