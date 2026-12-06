import type { UserRole } from '../../../shared/types'
import { getCurrentUser } from '../../../services/currentUser'
import RoleWorkspace from '../../../components/layout/RoleWorkspace'

export default function OrganizationAdminWorkspace() {
  const roles: UserRole[] = ['ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN']
  return <RoleWorkspace expectedRole={roles} loadUser={getCurrentUser} />
}
