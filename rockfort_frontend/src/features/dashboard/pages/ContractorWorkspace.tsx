import type { UserRole } from '../../../shared/types'
import { getCurrentUser } from '../../../services/currentUser'
import RoleWorkspace from '../../../components/layout/RoleWorkspace'

export default function ContractorWorkspace() {
  const role: UserRole = 'CONTRACTOR'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
