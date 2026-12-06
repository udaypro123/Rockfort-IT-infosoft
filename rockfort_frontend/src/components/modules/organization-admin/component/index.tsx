import type { UserRole } from '../../../../shared/types'
import { getCurrentUser } from '../api'
import RoleWorkspace from '../../shared/component/RoleWorkspace'

export default function OrganizationAdminWorkspace() {
  const roles: UserRole[] = ['ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN']
  return <RoleWorkspace expectedRole={roles} loadUser={getCurrentUser} />
}
