import type { UserRole } from '../../shared/types'

export const rolePaths: Record<UserRole, string> = {
  SUPER_ADMIN: '/modules/super-admin',
  ORGANIZATION_ADMIN: '/modules/organization-admin',
  SUB_ORGANIZATION_ADMIN: '/modules/organization-admin',
  PROJECT_MANAGER: '/modules/project-manager',
  SITE_ENGINEER: '/modules/site-engineer',
  CONTRACTOR: '/modules/contractor',
}
