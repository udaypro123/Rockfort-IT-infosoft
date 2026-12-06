import type { UserRole } from '../../../../shared/types'
import { getCurrentUser } from '../api'
import RoleWorkspace from '../../shared/component/RoleWorkspace'

export default function SuperAdminWorkspace() {
  const role: UserRole = 'SUPER_ADMIN'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
