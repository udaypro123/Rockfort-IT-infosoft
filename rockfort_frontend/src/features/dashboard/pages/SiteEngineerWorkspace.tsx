import type { UserRole } from '../../../shared/types'
import { getCurrentUser } from '../../../services/currentUser'
import RoleWorkspace from '../../../components/layout/RoleWorkspace'

export default function SiteEngineerWorkspace() {
  const role: UserRole = 'SITE_ENGINEER'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
