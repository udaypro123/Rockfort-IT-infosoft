import type { UserRole } from '../../../../shared/types'
import { getCurrentUser } from '../api'
import RoleWorkspace from '../../shared/component/RoleWorkspace'

export default function ContractorWorkspace() {
  const role: UserRole = 'CONTRACTOR'
  return <RoleWorkspace expectedRole={role} loadUser={getCurrentUser} />
}
