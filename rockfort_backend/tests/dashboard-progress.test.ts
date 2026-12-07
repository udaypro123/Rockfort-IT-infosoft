import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardService } from '../src/dbc/dashboard.dbc.js'

const dashboardData = vi.hoisted(() => ({
  projects: [] as Array<Record<string, unknown>>,
  tasks: [] as Array<Record<string, unknown>>,
  contractors: [] as Array<Record<string, unknown>>,
  expenses: [] as Array<Record<string, unknown>>,
}))

vi.mock('../src/models/project.model.js', () => ({
  Project: {
    find: vi.fn(() => ({
      select: vi.fn().mockImplementation(() => Promise.resolve(dashboardData.projects)),
    })),
  },
}))

vi.mock('../src/models/task.model.js', () => ({
  Task: {
    find: vi.fn(() => ({
      select: vi.fn().mockImplementation(() => Promise.resolve(dashboardData.tasks)),
    })),
  },
}))

vi.mock('../src/models/contractor.model.js', () => ({
  Contractor: {
    find: vi.fn(() => ({
      select: vi.fn().mockImplementation(() => Promise.resolve(dashboardData.contractors)),
    })),
  },
}))

vi.mock('../src/models/expense.model.js', () => ({
  Expense: {
    find: vi.fn(() => ({
      select: vi.fn().mockImplementation(() => Promise.resolve(dashboardData.expenses)),
    })),
  },
}))

vi.mock('../src/models/material-request.model.js', () => ({
  MaterialRequest: { countDocuments: vi.fn().mockResolvedValue(0) },
}))

vi.mock('../src/models/user.model.js', () => ({
  User: { countDocuments: vi.fn().mockResolvedValue(0) },
}))

vi.mock('../src/models/organization.model.js', () => ({
  Organization: { countDocuments: vi.fn().mockResolvedValue(1) },
}))

vi.mock('../src/dbc/project-access.dbc.js', () => ({
  visibleProjectIds: vi.fn().mockResolvedValue(null),
  projectIdsContain: vi.fn().mockReturnValue(true),
}))

describe('dashboard contractor progress', () => {
  beforeEach(() => {
    dashboardData.projects = [{
      name: 'Construction Project',
      status: 'ACTIVE',
      budget: 100,
      phases: [],
    }]
    dashboardData.tasks = []
    dashboardData.contractors = []
    dashboardData.expenses = []
  })

  it("averages only each contractor's latest progress report", async () => {
    dashboardData.contractors = [
      {
        invoices: [],
        progress: [
          { percentComplete: 20, updatedAt: new Date('2026-11-20T00:00:00.000Z') },
          { percentComplete: 80, updatedAt: new Date('2026-12-01T00:00:00.000Z') },
        ],
      },
      {
        invoices: [],
        progress: [
          { percentComplete: 40, updatedAt: new Date('2026-12-02T00:00:00.000Z') },
        ],
      },
    ]

    const dashboard = await new DashboardService().getDashboard({
      id: '507f1f77bcf86cd799439011',
      name: 'Super Admin',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      organizationId: null,
    })

    expect(dashboard.summary.contractorProgress).toBe(60)
  })
})
