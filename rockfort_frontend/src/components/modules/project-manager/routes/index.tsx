import type { RouteObject } from 'react-router-dom'
import ProjectManagerWorkspace from '../component'

export const projectManagerRoutes: RouteObject[] = [
  { path: '/modules/project-manager', element: <ProjectManagerWorkspace /> },
]
