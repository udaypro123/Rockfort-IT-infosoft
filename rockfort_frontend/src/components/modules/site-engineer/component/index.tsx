import type { UserRole } from '../../../../shared/types'
import { getCurrentUser } from '../api'
import RoleWorkspace from '../../shared/component/RoleWorkspace'

export default function SiteEngineerWorkspace() {
  const role: UserRole = 'SITE_ENGINEER'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
