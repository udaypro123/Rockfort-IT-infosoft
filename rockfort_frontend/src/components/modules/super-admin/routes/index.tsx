import type { RouteObject } from 'react-router-dom'
import SuperAdminWorkspace from '../component'

export const superAdminRoutes: RouteObject[] = [
  { path: '/modules/super-admin', element: <SuperAdminWorkspace /> },
]
