export type UserRole =
  | 'SUPER_ADMIN'
  | 'ORGANIZATION_ADMIN'
  | 'SUB_ORGANIZATION_ADMIN'
  | 'PROJECT_MANAGER'
  | 'SITE_ENGINEER'
  | 'CONTRACTOR'

export type CurrentUser = {
  id: string
  name: string
  email: string
  role: UserRole
  organizationId: string | null
  organizationName: string | null
}

export type PlatformUser = {
  id: string
  name: string
  email: string
  role: UserRole
  organizationId: string | null
  isActive: boolean
}

export type ProjectRecord = {
  _id: string
  name: string
  location: string
  description: string
  budget: number
  startDate: string
  expectedCompletionDate: string
  status: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED'
  phases: Array<{
    name: string
    startDate?: string
    endDate?: string
    milestones: Array<{
      name: string
      dueDate?: string
      status: 'PENDING' | 'COMPLETED'
    }>
  }>
}

export type TaskRecord = {
  _id: string
  title: string
  description: string
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  deadline?: string
  status: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'
  dependencies: Array<{ _id: string; title: string; status: string }>
  assignees: Array<{ _id: string; name: string }>
}

export type DashboardData = {
  summary: {
    totalProjects: number
    activeSites: number
    contractors: number
    pendingTasks: number
    delayedMilestones: number
    materialRequests: number
    estimatedBudget: number
    actualExpenses: number
    overallProgress: number
    budgetUtilization: number
    overBudgetCount: number
    completedTasks: number
    assignedTasks: number
    pendingApprovals: number
    pendingInvoices: number
    contractorProgress: number
    teamMembers: number
    organizations: number
  }
  projectStatus: Array<{ name: string; value: number }>
  taskStatus: Array<{ name: string; value: number }>
}

export type ContractorRecord = {
  _id: string
  companyName: string
  specialization: string
  contactPhone: string
  assignedProjects: Array<{ _id: string; name: string; status: string }>
  progress: Array<{ percentComplete: number; note: string }>
  invoices: Array<{ _id?: string; projectId?: string; amount: number; status: string; approvalHistory?: unknown[] }>
}

export type MaterialRecord = {
  _id: string
  name: string
  sku: string
  unit: string
  quantity: number
  reserved: number
}

export type MaterialRequestRecord = {
  _id: string
  projectId: { _id: string; name: string } | string
  materialId: { _id: string; name: string; sku: string; unit: string } | string
  quantity: number
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  approvalHistory: Array<{
    decision: 'APPROVED' | 'REJECTED'
    comment: string
    reviewedAt: string
  }>
}

export type BudgetProject = {
  projectId: string
  name: string
  status: string
  estimatedBudget: number
  actualExpenses: number
  utilization: number
  isOverBudget: boolean
  remaining: number
}

export type BudgetRecord = {
  estimatedBudget: number
  actualExpenses: number
  utilization: number
  overBudgetCount: number
  projects: BudgetProject[]
}

export type DocumentRecord = {
  _id: string
  name: string
  originalName: string
  category: 'BLUEPRINT' | 'INVOICE' | 'SITE_PHOTO' | 'CONTRACT' | 'REPORT' | 'OTHER'
  mimeType: string
  size: number
  createdAt: string
  uploadedBy?: { name: string }
}

export type NotificationRecord = {
  _id: string
  type: 'ASSIGNMENT' | 'DEADLINE' | 'APPROVAL' | 'PROJECT_UPDATE' | 'DOCUMENT' | 'COMMENT'
  title: string
  message: string
  resourceType: string
  readAt: string | null
  createdAt: string
}

export type OrganizationRecord = {
  _id: string
  name: string
  slug: string
}

export type ActivityRecord = {
  _id: string
  actorId?: { name: string; email: string; role: string }
  action: string
  resourceType: string
  resourceId: string
  createdAt: string
  details: Record<string, unknown>
}
