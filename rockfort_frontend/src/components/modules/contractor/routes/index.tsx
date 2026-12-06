import type { RouteObject } from 'react-router-dom'
import ContractorWorkspace from '../component'

export const contractorRoutes: RouteObject[] = [
  { path: '/modules/contractor', element: <ContractorWorkspace /> },
]
