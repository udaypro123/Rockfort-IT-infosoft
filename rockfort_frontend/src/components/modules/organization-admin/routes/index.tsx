import type { RouteObject } from 'react-router-dom'
import OrganizationAdminWorkspace from '../component'

export const organizationAdminRoutes: RouteObject[] = [
  { path: '/modules/organization-admin', element: <OrganizationAdminWorkspace /> },
]
