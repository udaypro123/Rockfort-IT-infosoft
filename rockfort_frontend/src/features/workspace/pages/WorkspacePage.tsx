import axios from 'axios'
import {
  Bell,
  Building2,
  Eye,
  EyeOff,
  LogOut,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../../../shared/api/client'
import {
  type ActivityRecord,
  type BudgetRecord,
  type ContractorRecord,
  type CurrentUser,
  type DashboardData,
  type DocumentRecord,
  type MaterialRecord,
  type MaterialRequestRecord,
  type NotificationRecord,
  type OrganizationRecord,
  type PlatformUser,
  type ProjectRecord,
  type TaskRecord,
} from '../../../shared/types'
import { NAV_ITEMS, ROLE_LABELS } from '../navigation'
import ThemeSelector from '../../../components/theme/ThemeSelector'
import '../styles/workspace.css'
import { useWorkspaceSocket } from '../hooks/useWorkspaceSocket'

export default function WorkspacePage({
  initialUser,
}: {
  initialUser?: CurrentUser
}) {
  const navigate = useNavigate()
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('rockfort_token'),
  )
  const [user, setUser] = useState<CurrentUser | null>(initialUser ?? null)
  const [users, setUsers] = useState<PlatformUser[]>([])
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([])
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [tasks, setTasks] = useState<TaskRecord[]>([])
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [contractors, setContractors] = useState<ContractorRecord[]>([])
  const [materials, setMaterials] = useState<MaterialRecord[]>([])
  const [materialRequests, setMaterialRequests] = useState<MaterialRequestRecord[]>([])
  const [budget, setBudget] = useState<BudgetRecord | null>(null)
  const [showExpenseModal, setShowExpenseModal] = useState(false)
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [showDocumentModal, setShowDocumentModal] = useState(false)
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [activity, setActivity] = useState<ActivityRecord[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [loading, setLoading] = useState(
    () => Boolean(localStorage.getItem('rockfort_token')) && !initialUser,
  )
  const [authError, setAuthError] = useState('')
  const [showUserModal, setShowUserModal] = useState(false)
  const [showUserPassword, setShowUserPassword] = useState(false)
  const [showProjectModal, setShowProjectModal] = useState(false)
  const [showTaskModal, setShowTaskModal] = useState(false)
  const [projectFilter, setProjectFilter] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const logout = useCallback(() => {
    localStorage.removeItem('rockfort_token')
    setToken(null)
    setUser(null)
    setUsers([])
    navigate('/login', { replace: true })
  }, [navigate])

  useEffect(() => {
    if (!token || initialUser) return
    void Promise.all([
      api
        .get<{ user: CurrentUser }>('/auth/me')
        .then((response) => setUser(response.data.user))
        .catch(() => logout()),
      api
        .get('/health')
        .then(() => undefined)
        .catch(() => undefined),
    ]).finally(() => setLoading(false))
  }, [initialUser, logout, token])

  useEffect(() => {
    if (!user || !['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN'].includes(user.role)) {
      return
    }
    api
      .get<{ users: PlatformUser[] }>('/auth/users')
      .then((response) => setUsers(response.data.users))
      .catch(() => setUsers([]))
  }, [user])

  useEffect(() => {
    if (!user) return
    api
      .get<{ organizations: OrganizationRecord[] }>('/organizations')
      .then((response) => setOrganizations(response.data.organizations))
      .catch(() => setOrganizations([]))
    api
      .get<{ projects: ProjectRecord[] }>('/projects')
      .then((response) => {
        setProjects(response.data.projects)
        if (!projectFilter && response.data.projects.length) {
          setProjectFilter(response.data.projects[0]._id)
        }
      })
      .catch(() => setProjects([]))
    api
      .get<{ tasks: TaskRecord[] }>('/tasks')
      .then((response) => setTasks(response.data.tasks))
      .catch(() => setTasks([]))
    api
      .get<DashboardData>('/dashboard')
      .then((response) => setDashboard(response.data))
      .catch(() => setDashboard(null))
    api
      .get<{ contractors: ContractorRecord[] }>('/contractors')
      .then((response) => setContractors(response.data.contractors))
      .catch(() => setContractors([]))
    api
      .get<{ materials: MaterialRecord[] }>('/inventory/materials')
      .then((response) => setMaterials(response.data.materials))
      .catch(() => setMaterials([]))
    api
      .get<{ requests: MaterialRequestRecord[] }>('/inventory/requests')
      .then((response) => setMaterialRequests(response.data.requests))
      .catch(() => setMaterialRequests([]))
    api
      .get<{ budget: BudgetRecord }>('/expenses/budget')
      .then((response) => setBudget(response.data.budget))
      .catch(() => setBudget(null))
    api
      .get<{ notifications: NotificationRecord[] }>('/notifications')
      .then((response) => setNotifications(response.data.notifications))
      .catch(() => setNotifications([]))
    api
      .get<{ activity: ActivityRecord[] }>('/notifications/activity')
      .then((response) => setActivity(response.data.activity))
      .catch(() => setActivity([]))
  }, [user, projectFilter])

  useWorkspaceSocket({
    token,
    projectFilter,
    onTasks: setTasks,
    onProjects: setProjects,
    onNotification: (notification) =>
      setNotifications((current) => [notification, ...current]),
    onActivity: setActivity,
  })

  useEffect(() => {
    if (!user || activeNav !== 'Documents' || !projectFilter) {
      return
    }
    api
      .get<{ documents: DocumentRecord[] }>(`/documents?projectId=${projectFilter}`)
      .then((response) => setDocuments(response.data.documents))
      .catch(() => setDocuments([]))
  }, [activeNav, projectFilter, user])

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      await api.post('/auth/users', {
        name: String(form.get('name')),
        email: String(form.get('email')),
        password: String(form.get('password')),
        role: String(form.get('role')),
      })
      closeUserModal()
      const response = await api.get<{ users: PlatformUser[] }>('/auth/users')
      setUsers(response.data.users)
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not create user')
      }
    }
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      await api.post('/projects', {
        name: String(form.get('name')),
        location: String(form.get('location')),
        description: String(form.get('description') || ''),
        budget: Number(form.get('budget') || 0),
        startDate: String(form.get('startDate')),
        expectedCompletionDate: String(form.get('expectedCompletionDate')),
        status: String(form.get('status')),
        team: [],
        phases: [],
      })
      setShowProjectModal(false)
      const [projectResponse, dashboardResponse] = await Promise.all([
        api.get<{ projects: ProjectRecord[] }>('/projects'),
        api.get<DashboardData>('/dashboard'),
      ])
      setProjects(projectResponse.data.projects)
      setDashboard(dashboardResponse.data)
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not create project')
      }
    }
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      await api.post('/tasks', {
        projectId: String(form.get('projectId')),
        title: String(form.get('title')),
        description: String(form.get('description') || ''),
        priority: String(form.get('priority')),
        deadline: String(form.get('deadline') || '') || undefined,
      })
      setShowTaskModal(false)
      const response = await api.get<{ tasks: TaskRecord[] }>(
        `/tasks${projectFilter ? `?projectId=${projectFilter}` : ''}`,
      )
      setTasks(response.data.tasks)
      const dashboardResponse = await api.get<DashboardData>('/dashboard')
      setDashboard(dashboardResponse.data)
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not create task')
      }
    }
  }

  async function handleCreateExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const idempotencyKey =
      globalThis.crypto?.randomUUID?.() ||
      `expense-${Date.now()}-${Math.random()}`
    try {
      await api.post('/expenses', {
        projectId: String(form.get('projectId')),
        description: String(form.get('description')),
        type: String(form.get('type')),
        amount: Number(form.get('amount')),
        expenseDate: String(form.get('expenseDate')),
        idempotencyKey,
      })
      setShowExpenseModal(false)
      const [budgetResponse, dashboardResponse] = await Promise.all([
        api.get<{ budget: BudgetRecord }>('/expenses/budget'),
        api.get<DashboardData>('/dashboard'),
      ])
      setBudget(budgetResponse.data.budget)
      setDashboard(dashboardResponse.data)
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not create expense')
      }
    }
  }

  async function handleUploadDocument(event: FormEvent<HTMLFormElement>) {
      event.preventDefault()
      const form = event.currentTarget
      const formData = new FormData(form)
      try {
        await api.post('/documents', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setShowDocumentModal(false)
        if (projectFilter) {
          const response = await api.get<{ documents: DocumentRecord[] }>(
            `/documents?projectId=${projectFilter}`,
          )
          setDocuments(response.data.documents)
        }
      } catch (error) {
        if (axios.isAxiosError(error)) {
          setAuthError(error.response?.data?.message || 'Could not upload document')
        }
      }
  }

  async function downloadDocument(documentId: string) {
      try {
        const response = await api.get(`/documents/${documentId}/download`, {
          responseType: 'blob',
        })
        const disposition = response.headers['content-disposition'] as string | undefined
        const filenameMatch = disposition?.match(/filename="?([^";]+)"?/)
        const filename = filenameMatch?.[1] || `document-${documentId}`
        const url = URL.createObjectURL(response.data)
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        link.click()
        URL.revokeObjectURL(url)
      } catch (error) {
        if (axios.isAxiosError(error)) {
          setAuthError(error.response?.data?.message || 'Could not download document')
        }
      }
  }

  async function deleteDocument(documentId: string) {
    try {
      await api.delete(`/documents/${documentId}`)
      setDocuments((current) =>
        current.filter((document) => document._id !== documentId),
      )
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not delete document')
      }
    }
  }

  async function markNotificationRead(notificationId: string) {
    await api.patch(`/notifications/${notificationId}/read`)
    setNotifications((current) =>
      current.map((notification) =>
        notification._id === notificationId
          ? { ...notification, readAt: new Date().toISOString() }
          : notification,
      ),
    )
  }

  async function markAllNotificationsRead() {
    await api.patch('/notifications/read-all')
    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        readAt: notification.readAt ?? new Date().toISOString(),
      })),
    )
  }

  async function runServerSearch() {
    const search = searchQuery.trim()
    if (activeNav === 'Projects' || activeNav === 'Sites' || activeNav === 'My Projects') {
      const response = await api.get<{ projects: ProjectRecord[] }>(
        `/projects?search=${encodeURIComponent(search)}&limit=20&page=1`,
      )
      setProjects(response.data.projects)
    } else if (activeNav === 'Tasks') {
      const response = await api.get<{ tasks: TaskRecord[] }>(
        `/tasks?search=${encodeURIComponent(search)}&limit=20&page=1`,
      )
      setTasks(response.data.tasks)
    } else if (activeNav === 'Contractors') {
      const response = await api.get<{ contractors: ContractorRecord[] }>(
        `/contractors?search=${encodeURIComponent(search)}&limit=20&page=1`,
      )
      setContractors(response.data.contractors)
    } else if (activeNav === 'Inventory') {
      const response = await api.get<{ materials: MaterialRecord[] }>(
        `/inventory/materials?search=${encodeURIComponent(search)}&limit=20&page=1`,
      )
      setMaterials(response.data.materials)
    }
  }

  async function requestInventory(materialId: string) {
    if (!projectFilter) {
      setAuthError('Select a project before requesting inventory')
      return
    }
    const quantity = Number(window.prompt('Requested quantity', '1'))
    if (!Number.isFinite(quantity) || quantity <= 0) return
    const idempotencyKey = globalThis.crypto?.randomUUID?.() || `request-${Date.now()}-${Math.random()}`
    try {
      await api.post('/inventory/requests', { projectId: projectFilter, materialId, quantity, idempotencyKey })
      const response = await api.get<{ requests: MaterialRequestRecord[] }>('/inventory/requests')
      setMaterialRequests(response.data.requests)
    } catch (error) {
      if (axios.isAxiosError(error)) setAuthError(error.response?.data?.message || 'Could not request inventory')
    }
  }

  async function reviewInventoryRequest(requestId: string, decision: 'APPROVED' | 'REJECTED') {
    const comment = window.prompt(`${decision === 'APPROVED' ? 'Approval' : 'Rejection'} comment`, '') || ''
    try {
      await api.patch(`/inventory/requests/${requestId}/review`, { decision, comment })
      const response = await api.get<{ requests: MaterialRequestRecord[] }>('/inventory/requests')
      setMaterialRequests(response.data.requests)
      const materialResponse = await api.get<{ materials: MaterialRecord[] }>('/inventory/materials')
      setMaterials(materialResponse.data.materials)
    } catch (error) {
      if (axios.isAxiosError(error)) setAuthError(error.response?.data?.message || 'Could not review request')
    }
  }

  async function reviewContractorInvoice(invoiceId: string, decision: 'APPROVED' | 'REJECTED') {
    try {
      await api.patch(`/contractors/invoices/${invoiceId}/review`, { decision })
      const response = await api.get<{ contractors: ContractorRecord[] }>('/contractors')
      setContractors(response.data.contractors)
      setAuthError('')
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not review invoice')
      }
    }
  }

  async function adjustInventory(materialId: string) {
    const adjustment = Number(window.prompt('Stock adjustment (+/- quantity)', '0'))
    if (!Number.isFinite(adjustment) || adjustment === 0) return
    const idempotencyKey = globalThis.crypto?.randomUUID?.() || `movement-${Date.now()}-${Math.random()}`
    try {
      await api.patch(`/inventory/materials/${materialId}/adjust`, { adjustment, idempotencyKey })
      const response = await api.get<{ materials: MaterialRecord[] }>('/inventory/materials')
      setMaterials(response.data.materials)
    } catch (error) {
      if (axios.isAxiosError(error)) setAuthError(error.response?.data?.message || 'Could not adjust stock')
    }
  }

  async function submitContractorProgress() {
    if (!projectFilter) {
      setAuthError('Select an assigned project')
      return
    }
    const percentComplete = Number(window.prompt('Percent complete', '0'))
    if (!Number.isFinite(percentComplete) || percentComplete < 0 || percentComplete > 100) return
    const note = window.prompt('Progress note', '') || ''
    try {
      await api.post('/contractors/progress', { projectId: projectFilter, percentComplete, note })
      const response = await api.get<{ contractors: ContractorRecord[] }>('/contractors')
      setContractors(response.data.contractors)
    } catch (error) {
      if (axios.isAxiosError(error)) setAuthError(error.response?.data?.message || 'Could not submit progress')
    }
  }

  async function submitContractorInvoice() {
    if (!projectFilter) {
      setAuthError('Select an assigned project')
      return
    }
    const amount = Number(window.prompt('Invoice amount', '0'))
    if (!Number.isFinite(amount) || amount <= 0) return
    try {
      await api.post('/contractors/invoices', { projectId: projectFilter, amount })
      const response = await api.get<{ contractors: ContractorRecord[] }>('/contractors')
      setContractors(response.data.contractors)
    } catch (error) {
      if (axios.isAxiosError(error)) setAuthError(error.response?.data?.message || 'Could not submit invoice')
    }
  }

  async function updateOrganization(organization: OrganizationRecord) {
    const name = window.prompt('Organization name', organization.name)
    if (!name?.trim() || name.trim() === organization.name) return
    try {
      await api.patch(`/organizations/${organization._id}`, { name: name.trim() })
      const response = await api.get<{ organizations: OrganizationRecord[] }>('/organizations')
      setOrganizations(response.data.organizations)
    } catch (error) {
      if (axios.isAxiosError(error)) setAuthError(error.response?.data?.message || 'Could not update organization')
    }
  }

  async function changeTaskStatus(taskId: string, status: TaskRecord['status']) {
    const previousTasks = tasks
    setTasks((current) =>
      current.map((task) =>
        task._id === taskId ? { ...task, status } : task,
      ),
    )
    try {
      await api.patch(`/tasks/${taskId}/status`, { status })
      const response = await api.get<{ tasks: TaskRecord[] }>(
        `/tasks${projectFilter ? `?projectId=${projectFilter}` : ''}`,
      )
      setTasks(response.data.tasks)
      const dashboardResponse = await api.get<DashboardData>('/dashboard')
      setDashboard(dashboardResponse.data)
    } catch (error) {
      setTasks(previousTasks)
      if (axios.isAxiosError(error)) {
        setAuthError(error.response?.data?.message || 'Could not update task')
      }
    }
  }

  if (loading) {
    return <div className="loading-screen">Loading Rockfort...</div>
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  const navItems = NAV_ITEMS[user.role]
  const canManageUsers =
    user.role === 'SUPER_ADMIN'
    || user.role === 'ORGANIZATION_ADMIN'
    || user.role === 'SUB_ORGANIZATION_ADMIN'

  function closeUserModal() {
    setShowUserModal(false)
    setShowUserPassword(false)
    setAuthError('')
  }

  return (
    <main className="dashboard-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand">
          <div className="brand-mark small"><Building2 size={19} /></div>
          <strong>Rockfort</strong>
        </div>
        <nav className="side-nav" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                type="button"
                key={item.label}
                className={activeNav === item.label ? 'active' : ''}
                onClick={() => {
                  setActiveNav(item.label)
                  setSidebarOpen(false)
                }}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="sidebar-footer">
          <span>{user.organizationName || 'Rockfort Global'}</span>
          <button type="button" onClick={logout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu"
            aria-label="Open navigation"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} />
          </button>
          <label className="search-box">
            <Search size={16} />
            <input
              aria-label="Search"
              placeholder="Search projects, tasks, users..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void runServerSearch()
              }}
            />
          </label>
          <button
            type="button"
            className="icon-button"
            aria-label="Notifications"
            onClick={() => setActiveNav('Notifications')}
          >
            <Bell size={18} />
          </button>
          <ThemeSelector />
          <div className="user-chip">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{user.name}</strong>
              <span>{ROLE_LABELS[user.role]}</span>
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="page-heading">
            <div>
              <p>Operations</p>
              <h2>{activeNav}</h2>
            </div>
            {canManageUsers && ['Dashboard', 'Users', 'Teams'].includes(activeNav) && (
              <button
                type="button"
                className="primary-button compact"
                onClick={() => {
                  setAuthError('')
                  setShowUserPassword(false)
                  setShowUserModal(true)
                }}
              >
                <Plus size={16} /> Add user
              </button>
            )}
            {['ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role) &&
              (activeNav === 'Projects' || activeNav === 'Sites') && (
                <button
                  type="button"
                  className="primary-button compact"
                  onClick={() => setShowProjectModal(true)}
                >
                  <Plus size={16} /> New project
                </button>
              )}
            {['ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER', 'SITE_ENGINEER'].includes(user.role) &&
              activeNav === 'Tasks' && (
                <button
                  type="button"
                  className="primary-button compact"
                  onClick={() => setShowTaskModal(true)}
                >
                  <Plus size={16} /> New task
                </button>
              )}
            {['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role) &&
              activeNav === 'Budget' && (
                <button
                  type="button"
                  className="primary-button compact"
                  onClick={() => setShowExpenseModal(true)}
                >
                  <Plus size={16} /> Add expense
                </button>
              )}
            {['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER', 'SITE_ENGINEER'].includes(user.role) &&
              activeNav === 'Documents' && (
                <button
                  type="button"
                  className="primary-button compact"
                  onClick={() => setShowDocumentModal(true)}
                  disabled={!projectFilter}
                >
                  <Plus size={16} /> Upload document
                </button>
              )}
          </div>

          {activeNav === 'Dashboard' ? (
            <>
              {(() => {
                const summary = dashboard?.summary
                const tasksInProgress = dashboard?.taskStatus.find((item) => item.name === 'In progress')?.value ?? 0
                const primaryCards: Array<{ label: string; value: string | number }> =
                  user.role === 'SUPER_ADMIN'
                    ? [
                        { label: 'Organizations', value: summary?.organizations ?? organizations.length },
                        { label: 'Projects', value: summary?.totalProjects ?? projects.length },
                        { label: 'Active projects', value: summary?.activeSites ?? 0 },
                        { label: 'Pending approvals', value: summary?.pendingApprovals ?? 0 },
                      ]
                    : user.role === 'ORGANIZATION_ADMIN' || user.role === 'SUB_ORGANIZATION_ADMIN'
                      ? [
                          { label: 'Organization projects', value: summary?.totalProjects ?? projects.length },
                          { label: 'Team members', value: summary?.teamMembers ?? users.length },
                          { label: 'Contractors', value: summary?.contractors ?? contractors.length },
                          { label: 'Pending approvals', value: summary?.pendingApprovals ?? 0 },
                        ]
                      : user.role === 'PROJECT_MANAGER'
                        ? [
                            { label: 'My projects', value: summary?.totalProjects ?? projects.length },
                            { label: 'Active sites', value: summary?.activeSites ?? 0 },
                            { label: 'Tasks in progress', value: tasksInProgress },
                            { label: 'Delayed milestones', value: summary?.delayedMilestones ?? 0 },
                          ]
                        : user.role === 'SITE_ENGINEER'
                          ? [
                              { label: 'Assigned tasks', value: summary?.assignedTasks ?? tasks.length },
                              { label: 'Open tasks', value: summary?.pendingTasks ?? 0 },
                              { label: 'My material requests', value: summary?.materialRequests ?? 0 },
                              { label: 'Completed tasks', value: summary?.completedTasks ?? 0 },
                            ]
                          : [
                              { label: 'My assigned projects', value: summary?.totalProjects ?? projects.length },
                              { label: 'My assigned tasks', value: summary?.assignedTasks ?? tasks.length },
                              { label: 'Reported work progress', value: `${summary?.contractorProgress ?? 0}%` },
                              { label: 'Invoices awaiting review', value: summary?.pendingInvoices ?? 0 },
                            ]
                const secondaryCards: Array<{ label: string; value: string | number }> =
                  user.role === 'SUPER_ADMIN'
                    ? [
                        { label: 'Users', value: summary?.teamMembers ?? users.length },
                        { label: 'Contractors', value: summary?.contractors ?? contractors.length },
                        { label: 'Actual expenses', value: `$${(summary?.actualExpenses ?? 0).toLocaleString()}` },
                        { label: 'Overall progress', value: `${summary?.overallProgress ?? 0}%` },
                      ]
                    : user.role === 'ORGANIZATION_ADMIN' || user.role === 'SUB_ORGANIZATION_ADMIN'
                      ? [
                          { label: 'Active sites', value: summary?.activeSites ?? 0 },
                          { label: 'Open tasks', value: summary?.pendingTasks ?? 0 },
                          { label: 'Actual expenses', value: `$${(summary?.actualExpenses ?? 0).toLocaleString()}` },
                          { label: 'Budget utilization', value: `${summary?.budgetUtilization ?? 0}%` },
                        ]
                      : user.role === 'PROJECT_MANAGER'
                        ? [
                            { label: 'Overall progress', value: `${summary?.overallProgress ?? 0}%` },
                            { label: 'Contractors', value: summary?.contractors ?? 0 },
                            { label: 'Actual expenses', value: `$${(summary?.actualExpenses ?? 0).toLocaleString()}` },
                            { label: 'Budget utilization', value: `${summary?.budgetUtilization ?? 0}%` },
                          ]
                        : user.role === 'SITE_ENGINEER'
                          ? [
                              { label: 'Tasks in review', value: dashboard?.taskStatus.find((item) => item.name === 'Review')?.value ?? 0 },
                              { label: 'Tasks completed', value: summary?.completedTasks ?? 0 },
                              { label: 'Active sites', value: summary?.activeSites ?? 0 },
                              { label: 'Delayed milestones', value: summary?.delayedMilestones ?? 0 },
                            ]
                          : [
                              { label: 'Tasks awaiting review', value: dashboard?.taskStatus.find((item) => item.name === 'Review')?.value ?? 0 },
                              { label: 'Completed tasks', value: summary?.completedTasks ?? 0 },
                              { label: 'Open tasks', value: summary?.pendingTasks ?? 0 },
                              { label: 'Project progress', value: `${summary?.overallProgress ?? 0}%` },
                            ]
                return (
                  <>
                    <section className="metric-grid">
                      {primaryCards.map((card, index) => (
                        <article className={index === 0 ? 'metric-card primary' : 'metric-card'} key={card.label}>
                          <span>{card.label}</span>
                          <strong>{card.value}</strong>
                        </article>
                      ))}
                    </section>
                    <section className="metric-grid secondary-metrics">
                      {secondaryCards.map((card) => (
                        <article className="metric-card" key={card.label}>
                          <span>{card.label}</span>
                          <strong>{card.value}</strong>
                        </article>
                      ))}
                    </section>
                  </>
                )
              })()}
              <section className="chart-grid">
                <article className="panel chart-panel">
                  <div className="panel-heading"><div><span>Portfolio</span><h3>Project status</h3></div></div>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard?.projectStatus ?? []}>
                        <CartesianGrid stroke="var(--theme-border)" vertical={false} />
                        <XAxis dataKey="name" stroke="var(--theme-muted)" fontSize={13} />
                        <YAxis allowDecimals={false} stroke="var(--theme-muted)" fontSize={13} />
                        <Tooltip
                          cursor={{ fill: 'var(--theme-hover)' }}
                          contentStyle={{
                            background: 'var(--theme-surface-solid)',
                            border: '1px solid var(--theme-border)',
                            color: 'var(--theme-text)',
                          }}
                        />
                        <Bar dataKey="value" fill="var(--brand-primary)" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>
                <article className="panel chart-panel">
                  <div className="panel-heading"><div><span>Work</span><h3>Task status</h3></div></div>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard?.taskStatus ?? []}>
                        <CartesianGrid stroke="var(--theme-border)" vertical={false} />
                        <XAxis dataKey="name" stroke="var(--theme-muted)" fontSize={13} />
                        <YAxis allowDecimals={false} stroke="var(--theme-muted)" fontSize={13} />
                        <Tooltip
                          cursor={{ fill: 'var(--theme-hover)' }}
                          contentStyle={{
                            background: 'var(--theme-surface-solid)',
                            border: '1px solid var(--theme-border)',
                            color: 'var(--theme-text)',
                          }}
                        />
                        <Bar dataKey="value" fill="var(--brand-secondary)" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              </section>
              {canManageUsers && (
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <span>People</span>
                      <h3>Organization users</h3>
                    </div>
                  </div>
                  {users.length === 0 ? (
                    <div className="empty-state">No users found.</div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
                        <tbody>
                          {users.map((item) => (
                            <tr key={item.id}>
                              <td>{item.name}</td>
                              <td>{item.email}</td>
                              <td>{ROLE_LABELS[item.role]}</td>
                              <td><span className={item.isActive ? 'status-pill' : 'status-pill inactive'}>{item.isActive ? 'Active' : 'Inactive'}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
            </>
          ) : (
            activeNav === 'Users' || activeNav === 'Teams' ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>People</span><h3>{activeNav === 'Users' ? 'Platform users' : 'Organization team'}</h3></div>
                </div>
                {users.length === 0 ? (
                  <div className="empty-state">No users found.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
                      <tbody>
                        {users.map((item) => (
                          <tr key={item.id}>
                            <td>{item.name}</td>
                            <td>{item.email}</td>
                            <td>{ROLE_LABELS[item.role]}</td>
                            <td><span className={item.isActive ? 'status-pill' : 'status-pill inactive'}>{item.isActive ? 'Active' : 'Inactive'}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeNav === 'Approvals' ? (
              <>
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Review queue</span><h3>Material request approvals</h3></div>
                </div>
                {materialRequests.length === 0 ? (
                  <div className="empty-state">No material requests are available in your work scope.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Material</th><th>Project</th><th>Quantity</th><th>Status</th><th>Decision</th></tr></thead>
                      <tbody>
                        {materialRequests.map((request) => {
                          const material = typeof request.materialId === 'object' ? request.materialId : null
                          const project = typeof request.projectId === 'object' ? request.projectId : null
                          return (
                            <tr key={request._id}>
                              <td>{material?.name ?? 'Material'}</td>
                              <td>{project?.name ?? 'Project'}</td>
                              <td>{request.quantity}</td>
                              <td><span className="status-pill">{request.status}</span></td>
                              <td>
                                {request.status === 'PENDING' && ['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role)
                                  ? <>
                                      <button type="button" className="table-action" onClick={() => void reviewInventoryRequest(request._id, 'APPROVED')}>Approve</button>
                                      <button type="button" className="table-action danger" onClick={() => void reviewInventoryRequest(request._id, 'REJECTED')}>Reject</button>
                                    </>
                                  : request.approvalHistory.at(-1)?.comment || 'No decision recorded'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              {['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role) && (
                <section className="panel">
                  <div className="panel-heading">
                    <div><span>Review queue</span><h3>Contractor invoices</h3></div>
                  </div>
                  {contractors.every((contractor) => !contractor.invoices.some((invoice) => invoice.status === 'SUBMITTED')) ? (
                    <div className="empty-state">No contractor invoices are awaiting review.</div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Contractor</th><th>Project</th><th>Amount</th><th>Decision</th></tr></thead>
                        <tbody>
                          {contractors.flatMap((contractor) =>
                            contractor.invoices
                              .filter((invoice) => invoice.status === 'SUBMITTED')
                              .map((invoice) => (
                                <tr key={invoice._id}>
                                  <td>{contractor.companyName}</td>
                                  <td>{projects.find((project) => project._id === String(invoice.projectId))?.name ?? 'Assigned project'}</td>
                                  <td>${invoice.amount.toLocaleString()}</td>
                                  <td>
                                    <button
                                      type="button"
                                      className="table-action"
                                      disabled={!invoice._id}
                                      onClick={() => invoice._id && void reviewContractorInvoice(invoice._id, 'APPROVED')}
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      className="table-action danger"
                                      disabled={!invoice._id}
                                      onClick={() => invoice._id && void reviewContractorInvoice(invoice._id, 'REJECTED')}
                                    >
                                      Reject
                                    </button>
                                  </td>
                                </tr>
                              )),
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
              </>
            ) : activeNav === 'Notifications' ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Inbox</span><h3>Notifications</h3></div>
                  {notifications.some((notification) => !notification.readAt) && (
                    <button type="button" className="secondary-button" onClick={() => void markAllNotificationsRead()}>
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="empty-state">No notifications.</div>
                ) : (
                  <div className="notification-list">
                    {notifications.map((notification) => (
                      <button
                        type="button"
                        key={notification._id}
                        className={notification.readAt ? 'notification-item read' : 'notification-item'}
                        onClick={() => void markNotificationRead(notification._id)}
                      >
                        <span className="notification-type">{notification.type.replace('_', ' ')}</span>
                        <strong>{notification.title}</strong>
                        <p>{notification.message}</p>
                        <small>{new Date(notification.createdAt).toLocaleString()}</small>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ) : activeNav === 'Activity log' ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Audit trail</span><h3>Activity log</h3></div>
                </div>
                {activity.length === 0 ? (
                  <div className="empty-state">No activity recorded.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Actor</th><th>Action</th><th>Resource</th><th>Timestamp</th></tr></thead>
                      <tbody>
                        {activity.map((item) => (
                          <tr key={item._id}>
                            <td>{item.actorId?.name || 'System'}</td>
                            <td>{item.action.replaceAll('_', ' ')}</td>
                            <td>{item.resourceType} #{item.resourceId.slice(-6)}</td>
                            <td>{new Date(item.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeNav === 'Documents' ? (
              <section>
                <div className="project-filter">
                  <label>
                    Project
                    <select
                      value={projectFilter}
                      onChange={(event) => setProjectFilter(event.target.value)}
                    >
                      <option value="">Select project</option>
                      {projects.map((project) => (
                        <option key={project._id} value={project._id}>{project.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <section className="panel">
                  <div className="panel-heading">
                    <div><span>Project files</span><h3>Documents and photographs</h3></div>
                  </div>
                  {!projectFilter ? (
                    <div className="empty-state">Select a project to view documents.</div>
                  ) : documents.length === 0 ? (
                    <div className="empty-state">No documents uploaded for this project.</div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Name</th><th>Category</th><th>Type</th><th>Size</th><th>Actions</th></tr></thead>
                        <tbody>
                          {documents.map((document) => (
                            <tr key={document._id}>
                              <td>{document.name}</td>
                              <td>{document.category.replace('_', ' ')}</td>
                              <td>{document.mimeType}</td>
                              <td>{Math.max(1, Math.round(document.size / 1024))} KB</td>
                              <td>
                                <button type="button" className="table-action" onClick={() => void downloadDocument(document._id)}>Download</button>
                                {['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role) && (
                                  <button type="button" className="table-action danger" onClick={() => void deleteDocument(document._id)}>Delete</button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </section>
            ) : activeNav === 'Budget' ? (
              <section>
                <section className="metric-grid secondary-metrics">
                  <article className="metric-card"><span>Estimated budget</span><strong>${(budget?.estimatedBudget ?? 0).toLocaleString()}</strong></article>
                  <article className="metric-card"><span>Actual expenses</span><strong>${(budget?.actualExpenses ?? 0).toLocaleString()}</strong></article>
                  <article className="metric-card"><span>Budget utilization</span><strong>{budget?.utilization ?? 0}%</strong></article>
                  <article className="metric-card"><span>Over-budget projects</span><strong>{budget?.overBudgetCount ?? 0}</strong></article>
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <div><span>Financials</span><h3>Project budget utilization</h3></div>
                  </div>
                  {!budget?.projects.length ? (
                    <div className="empty-state">No project budgets available.</div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Project</th><th>Estimated</th><th>Actual</th><th>Utilization</th><th>Remaining</th></tr></thead>
                        <tbody>
                          {budget.projects.map((project) => (
                            <tr key={project.projectId} className={project.isOverBudget ? 'over-budget-row' : ''}>
                              <td>{project.name}</td>
                              <td>${project.estimatedBudget.toLocaleString()}</td>
                              <td>${project.actualExpenses.toLocaleString()}</td>
                              <td>
                                <span className={project.isOverBudget ? 'status-pill inactive' : 'status-pill'}>
                                  {project.utilization}%
                                </span>
                              </td>
                              <td>${project.remaining.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </section>
            ) : activeNav === 'Contractors' ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Workforce</span><h3>Contractors</h3></div>
                  {user.role === 'CONTRACTOR' && (
                    <div>
                      <button type="button" className="secondary-button" onClick={() => void submitContractorProgress()}>Submit progress</button>
                      <button type="button" className="primary-button compact" onClick={() => void submitContractorInvoice()}>Submit invoice</button>
                    </div>
                  )}
                </div>
                {contractors.length === 0 ? (
                  <div className="empty-state">No contractor profiles found.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Company</th><th>Specialization</th><th>Assigned projects</th><th>Progress</th><th>Invoices</th></tr></thead>
                      <tbody>
                        {contractors.map((contractor) => (
                          <tr key={contractor._id}>
                            <td>{contractor.companyName}</td>
                            <td>{contractor.specialization || '-'}</td>
                            <td>{contractor.assignedProjects.map((project) => project.name).join(', ') || '-'}</td>
                            <td>{contractor.progress.length ? `${contractor.progress.at(-1)?.percentComplete ?? 0}%` : '-'}</td>
                            <td>{contractor.invoices.length}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeNav === 'Inventory' ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Stock</span><h3>Materials and inventory</h3></div>
                  {authError && <p className="auth-error">{authError}</p>}
                </div>
                {materials.length === 0 ? (
                  <div className="empty-state">No materials have been added.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Material</th><th>SKU</th><th>Available</th><th>Reserved</th><th>Unit</th><th>Actions</th></tr></thead>
                      <tbody>
                        {materials.map((material) => (
                          <tr key={material._id}>
                            <td>{material.name}</td>
                            <td>{material.sku}</td>
                            <td>{Math.max(0, material.quantity - material.reserved)}</td>
                            <td>{material.reserved}</td>
                            <td>{material.unit}</td>
                            <td>
                              {user.role === 'SITE_ENGINEER' && (
                                <button type="button" className="table-action" onClick={() => void requestInventory(material._id)}>Request</button>
                              )}
                              {['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role) && (
                                <button type="button" className="table-action" onClick={() => void adjustInventory(material._id)}>Adjust</button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="panel-heading"><div><span>Workflow</span><h3>Material requests</h3></div></div>
                {materialRequests.length === 0 ? (
                  <div className="empty-state">No material requests.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Material</th><th>Project</th><th>Quantity</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody>
                        {materialRequests.map((request) => {
                          const material = typeof request.materialId === 'object' ? request.materialId : null
                          const project = typeof request.projectId === 'object' ? request.projectId : null
                          return (
                            <tr key={request._id}>
                              <td>{material?.name || 'Material'}</td>
                              <td>{project?.name || 'Project'}</td>
                              <td>{request.quantity}</td>
                              <td><span className="status-pill">{request.status}</span></td>
                              <td>
                                {request.status === 'PENDING' && ['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(user.role) && (
                                  <>
                                    <button type="button" className="table-action" onClick={() => void reviewInventoryRequest(request._id, 'APPROVED')}>Approve</button>
                                    <button type="button" className="table-action danger" onClick={() => void reviewInventoryRequest(request._id, 'REJECTED')}>Reject</button>
                                  </>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : (activeNav === 'Projects' || activeNav === 'Sites' || activeNav === 'My Projects') ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Portfolio</span><h3>Construction projects</h3></div>
                </div>
                {projects.length === 0 ? (
                  <div className="empty-state">No projects have been created.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Project</th><th>Location</th><th>Status</th>{!['SITE_ENGINEER', 'CONTRACTOR'].includes(user.role) && <th>Budget</th>}<th>Completion</th></tr></thead>
                      <tbody>
                        {projects.map((project) => (
                          <tr key={project._id}>
                            <td>{project.name}</td>
                            <td>{project.location}</td>
                            <td><span className="status-pill">{project.status.replace('_', ' ')}</span></td>
                            {!['SITE_ENGINEER', 'CONTRACTOR'].includes(user.role) && <td>${project.budget.toLocaleString()}</td>}
                            <td>{new Date(project.expectedCompletionDate).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeNav === 'Tasks' ? (
              <section>
                <div className="project-filter">
                  <label>
                    Project
                    <select
                      value={projectFilter}
                      onChange={async (event) => {
                        const nextProjectId = event.target.value
                        setProjectFilter(nextProjectId)
                        const response = await api.get<{ tasks: TaskRecord[] }>(
                          `/tasks${nextProjectId ? `?projectId=${nextProjectId}` : ''}`,
                        )
                        setTasks(response.data.tasks)
                      }}
                    >
                      <option value="">All projects</option>
                      {projects.map((project) => (
                        <option key={project._id} value={project._id}>{project.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="kanban-board">
                  {(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const).map((status) => (
                    <div
                      className="kanban-column"
                      key={status}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault()
                        const taskId = event.dataTransfer.getData('text/task-id')
                        if (taskId) void changeTaskStatus(taskId, status)
                      }}
                    >
                      <div className="kanban-heading">
                        <h3>{status.replace('_', ' ')}</h3>
                        <span>{tasks.filter((task) => task.status === status).length}</span>
                      </div>
                      {tasks.filter((task) => task.status === status).map((task) => (
                        <article
                          className="task-card"
                          key={task._id}
                          draggable
                          onDragStart={(event) => event.dataTransfer.setData('text/task-id', task._id)}
                        >
                          <div className="task-card-title">
                            <strong>{task.title}</strong>
                            <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span>
                          </div>
                          {task.description && <p>{task.description}</p>}
                          {task.dependencies.length > 0 && (
                            <small>{task.dependencies.filter((dependency) => dependency.status !== 'DONE').length} prerequisite(s) remaining</small>
                          )}
                        </article>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            ) : activeNav === 'Organizations' ? (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Platform</span><h3>Organizations</h3></div>
                </div>
                {organizations.length === 0 ? (
                  <div className="empty-state">No organizations found.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Name</th><th>Slug</th><th>Actions</th></tr></thead>
                      <tbody>
                        {organizations.map((organization) => (
                          <tr key={organization._id}>
                            <td>{organization.name}</td>
                            <td>{organization.slug}</td>
                            <td>
                              <button type="button" className="table-action" onClick={() => void updateOrganization(organization)}>Edit</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : (
              <section className="panel">
                <div className="panel-heading">
                  <div><span>Access scope</span><h3>{activeNav}</h3></div>
                </div>
                <div className="empty-state">
                  This module is available for {ROLE_LABELS[user.role]} accounts.
                </div>
              </section>
            )
          )}
        </div>
      </section>

      {showUserModal && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="add-user-title">
            <div className="modal-heading">
              <h3 id="add-user-title">Add organization user</h3>
              <button type="button" aria-label="Close" onClick={closeUserModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <label>Name<input name="name" required /></label>
              <label>Email<input name="email" type="email" required /></label>
              <label>
                Password
                <span className="modal-password-input">
                  <input
                    name="password"
                    type={showUserPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showUserPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showUserPassword}
                    onClick={() => setShowUserPassword((shown) => !shown)}
                  >
                    {showUserPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>
              <label>
                Role
                <select name="role" required>
                  {user.role === 'SUPER_ADMIN' && (
                    <option value="SUPER_ADMIN">Super Admin</option>
                  )}
                  <option value="SUB_ORGANIZATION_ADMIN">Sub Organization Admin</option>
                  <option value="PROJECT_MANAGER">Project Manager</option>
                  <option value="SITE_ENGINEER">Site Engineer</option>
                  <option value="CONTRACTOR">Contractor</option>
                </select>
              </label>
              {authError && <p className="auth-error">{authError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={closeUserModal}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">Create user</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showProjectModal && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="project-title">
            <div className="modal-heading">
              <h3 id="project-title">Create construction project</h3>
              <button type="button" aria-label="Close" onClick={() => setShowProjectModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateProject}>
              <label>Project name<input name="name" required /></label>
              <label>Location<input name="location" required /></label>
              <label>Description<input name="description" /></label>
              <label>Budget<input name="budget" type="number" min="0" step="0.01" defaultValue="0" /></label>
              <label>Start date<input name="startDate" type="date" required /></label>
              <label>Expected completion<input name="expectedCompletionDate" type="date" required /></label>
              <label>Status
                <select name="status" defaultValue="PLANNING">
                  <option value="PLANNING">Planning</option>
                  <option value="ACTIVE">Active</option>
                  <option value="ON_HOLD">On hold</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </label>
              {authError && <p className="auth-error">{authError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowProjectModal(false)}>Cancel</button>
                <button type="submit" className="primary-button">Create project</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showTaskModal && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="task-title">
            <div className="modal-heading">
              <h3 id="task-title">Create task</h3>
              <button type="button" aria-label="Close" onClick={() => setShowTaskModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateTask}>
              <label>Project
                <select name="projectId" required defaultValue={projectFilter}>
                  <option value="" disabled>Select project</option>
                  {projects.map((project) => (
                    <option key={project._id} value={project._id}>{project.name}</option>
                  ))}
                </select>
              </label>
              <label>Task title<input name="title" required /></label>
              <label>Description<input name="description" /></label>
              <label>Priority
                <select name="priority" defaultValue="MEDIUM">
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </label>
              <label>Deadline<input name="deadline" type="date" /></label>
              {authError && <p className="auth-error">{authError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowTaskModal(false)}>Cancel</button>
                <button type="submit" className="primary-button">Create task</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showExpenseModal && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="expense-title">
            <div className="modal-heading">
              <h3 id="expense-title">Record project expense</h3>
              <button type="button" aria-label="Close" onClick={() => setShowExpenseModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateExpense}>
              <label>Project
                <select name="projectId" required defaultValue="">
                  <option value="" disabled>Select project</option>
                  {projects.map((project) => (
                    <option key={project._id} value={project._id}>{project.name}</option>
                  ))}
                </select>
              </label>
              <label>Description<input name="description" required /></label>
              <label>Type
                <select name="type" defaultValue="OTHER">
                  <option value="MATERIAL">Material</option>
                  <option value="CONTRACTOR_PAYMENT">Contractor payment</option>
                  <option value="LABOR">Labor</option>
                  <option value="EQUIPMENT">Equipment</option>
                  <option value="TRANSPORT">Transport</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label>Amount<input name="amount" type="number" min="0.01" step="0.01" required /></label>
              <label>Expense date<input name="expenseDate" type="date" required /></label>
              {authError && <p className="auth-error">{authError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowExpenseModal(false)}>Cancel</button>
                <button type="submit" className="primary-button">Record expense</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showDocumentModal && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="document-title">
            <div className="modal-heading">
              <h3 id="document-title">Upload project document</h3>
              <button type="button" aria-label="Close" onClick={() => setShowDocumentModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleUploadDocument}>
              <input type="hidden" name="projectId" value={projectFilter} />
              <label>Document name<input name="name" required /></label>
              <label>Category
                <select name="category" defaultValue="OTHER">
                  <option value="BLUEPRINT">Blueprint</option>
                  <option value="INVOICE">Invoice</option>
                  <option value="SITE_PHOTO">Site photograph</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="REPORT">Report</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label>File
                <input
                  name="file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                  required
                />
              </label>
              {authError && <p className="auth-error">{authError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowDocumentModal(false)}>Cancel</button>
                <button type="submit" className="primary-button">Upload document</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}
