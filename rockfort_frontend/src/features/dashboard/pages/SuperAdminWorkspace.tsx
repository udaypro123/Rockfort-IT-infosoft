import type { UserRole } from '../../../shared/types'
import { getCurrentUser } from '../../../services/currentUser'
import RoleWorkspace from '../../../components/layout/RoleWorkspace'

export default function SuperAdminWorkspace() {
  const role: UserRole = 'SUPER_ADMIN'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
