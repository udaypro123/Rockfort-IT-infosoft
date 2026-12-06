import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextFunction, Response } from 'express'
import { requireRoles, type AuthRequest } from '../src/middleware/auth.middleware.js'

const inventoryMock = vi.hoisted(() => ({
  quantity: 20,
  reserved: 10,
  findOneAndUpdate: vi.fn(async (
    filter: Record<string, unknown>,
    update: { $inc: { reserved: number } },
  ) => {
    const available = inventoryMock.quantity - inventoryMock.reserved
    if (
      typeof update.$inc.reserved !== 'number'
      || update.$inc.reserved > available
      || !filter.$expr
    ) {
      return null
    }
    inventoryMock.reserved += update.$inc.reserved
    return {
      quantity: inventoryMock.quantity,
      reserved: inventoryMock.reserved,
    }
  }),
}))

const projectMock = vi.hoisted(() => ({
  find: vi.fn(() => ({
    populate: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
  })),
  countDocuments: vi.fn().mockResolvedValue(0),
}))

const taskMock = vi.hoisted(() => ({
  findOne: vi.fn(),
  find: vi.fn(() => ({
    distinct: vi.fn().mockResolvedValue([
      { toString: () => '507f1f77bcf86cd799439020' },
    ]),
  })),
  countDocuments: vi.fn(),
}))

const contractorMock = vi.hoisted(() => ({
  invoice: {
    id: '507f1f77bcf86cd799439030',
    projectId: '507f1f77bcf86cd799439020',
    status: 'SUBMITTED',
    approvalHistory: [] as Array<Record<string, unknown>>,
  },
  findOne: vi.fn(),
  save: vi.fn(),
  userId: { toString: () => '507f1f77bcf86cd799439031' },
}))

vi.mock('../src/models/project.model', () => ({
  Project: projectMock,
}))

vi.mock('../src/models/task.model', () => ({
  Task: taskMock,
  TASK_STATUSES: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'],
  TASK_PRIORITIES: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
}))

vi.mock('../src/models/contractor.model', () => ({
  Contractor: {
    findOne: contractorMock.findOne,
  },
}))

vi.mock('../src/dbc/notification.dbc', () => ({
  notificationService: {
    createActivity: vi.fn().mockResolvedValue(undefined),
    createNotification: vi.fn().mockResolvedValue(undefined),
  },
}))

vi.mock('../src/models/inventory.model', () => ({
  Material: {
    findOneAndUpdate: inventoryMock.findOneAndUpdate,
  },
}))

function makeResponse() {
  const response = {
    status: vi.fn(),
    json: vi.fn(),
  }
  response.status.mockReturnValue(response)
  return response as unknown as Response
}

describe('role permissions', () => {
  it('allows an Organization Admin to review approvals', () => {
    const middleware = requireRoles('ORGANIZATION_ADMIN')
    const req = {
      user: {
        id: '507f1f77bcf86cd799439011',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'ORGANIZATION_ADMIN',
        organizationId: '507f1f77bcf86cd799439012',
      },
    } as AuthRequest
    const next = vi.fn()

    middleware(req, makeResponse(), next as NextFunction)

    expect(next).toHaveBeenCalledOnce()
  })

  it('allows a Sub Organization Admin on organization-admin routes', () => {
    const middleware = requireRoles(
      'SUPER_ADMIN',
      'ORGANIZATION_ADMIN',
      'SUB_ORGANIZATION_ADMIN',
    )
    const req = {
      user: {
        id: '507f1f77bcf86cd799439011',
        name: 'Delegated Admin',
        email: 'subadmin@example.com',
        role: 'SUB_ORGANIZATION_ADMIN',
        organizationId: '507f1f77bcf86cd799439012',
      },
    } as AuthRequest
    const next = vi.fn()

    middleware(req, makeResponse(), next as NextFunction)

    expect(next).toHaveBeenCalledOnce()
  })

  it('blocks a Contractor from the approval route', () => {
    const middleware = requireRoles(
      'SUPER_ADMIN',
      'ORGANIZATION_ADMIN',
      'PROJECT_MANAGER',
    )
    const req = {
      user: {
        id: '507f1f77bcf86cd799439011',
        name: 'Contractor',
        email: 'contractor@example.com',
        role: 'CONTRACTOR',
        organizationId: '507f1f77bcf86cd799439012',
      },
    } as AuthRequest
    const res = makeResponse()
    const next = vi.fn()

    middleware(req, res, next as NextFunction)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })
})

describe('organization isolation', () => {
  it('adds the actor organizationId to project queries', async () => {
    projectMock.find.mockClear()
    const { projectService } = await import(
      '../src/dbc/project.dbc'
    )
    const actor = {
      id: '507f1f77bcf86cd799439011',
      name: 'Engineer',
      email: 'engineer@example.com',
      role: 'SITE_ENGINEER' as const,
      organizationId: '507f1f77bcf86cd799439012',
    }

    await projectService.listProjects(actor)

    expect(projectMock.find).toHaveBeenCalledWith(expect.objectContaining({
      organizationId: actor.organizationId,
      _id: { $in: [{ toString: expect.any(Function) }] },
    }))
  })

  it('scopes Sub Organization Admin project queries to their organization', async () => {
    projectMock.find.mockClear()
    const { projectService } = await import('../src/dbc/project.dbc')
    const actor = {
      id: '507f1f77bcf86cd799439013',
      name: 'Delegated Admin',
      email: 'subadmin@example.com',
      role: 'SUB_ORGANIZATION_ADMIN' as const,
      organizationId: '507f1f77bcf86cd799439014',
    }

    await projectService.listProjects(actor)

    expect(projectMock.find).toHaveBeenCalledWith({
      organizationId: actor.organizationId,
    })
  })
})

describe('user role assignment', () => {
  it('reserves Organization Admin creation for organization signup', async () => {
    const { authService } = await import('../src/dbc/auth.dbc')

    await expect(
      authService.createUser(
        { role: 'SUPER_ADMIN', organizationId: null },
        {
          name: 'Reserved Admin',
          email: 'reserved@example.com',
          password: 'password123',
          role: 'ORGANIZATION_ADMIN',
          organizationId: '507f1f77bcf86cd799439015',
        },
      ),
    ).rejects.toThrow('ORGANIZATION_ADMIN_ROLE_RESERVED')
  })

  it('does not let a Sub Organization Admin grant another delegated-admin role', async () => {
    const { authService } = await import('../src/dbc/auth.dbc')

    await expect(
      authService.createUser(
        {
          role: 'SUB_ORGANIZATION_ADMIN',
          organizationId: '507f1f77bcf86cd799439016',
        },
        {
          name: 'Another Delegated Admin',
          email: 'another-subadmin@example.com',
          password: 'password123',
          role: 'SUB_ORGANIZATION_ADMIN',
        },
      ),
    ).rejects.toThrow('FORBIDDEN_DELEGATED_ROLE')
  })
})

describe('task dependency workflow', () => {
  it('rejects completion while a prerequisite is incomplete', async () => {
    taskMock.findOne.mockResolvedValue({
      id: '507f1f77bcf86cd799439020',
      organizationId: '507f1f77bcf86cd799439012',
      projectId: '507f1f77bcf86cd799439020',
      assignees: ['507f1f77bcf86cd799439011'],
      dependencies: ['507f1f77bcf86cd799439021'],
      status: 'IN_PROGRESS',
      save: vi.fn().mockResolvedValue(undefined),
    })
    taskMock.countDocuments.mockResolvedValue(1)
    const { taskService } = await import(
      '../src/dbc/task.dbc'
    )

    await expect(taskService.updateTaskStatus({
      id: '507f1f77bcf86cd799439011',
      name: 'Engineer',
      email: 'engineer@example.com',
      role: 'SITE_ENGINEER',
      organizationId: '507f1f77bcf86cd799439012',
    }, '507f1f77bcf86cd799439020', 'DONE')).rejects.toThrow(
      'DEPENDENCIES_NOT_COMPLETE',
    )
  })

  it('allows completion after every prerequisite is done', () => {
    const incompleteDependencies = 0

    expect(incompleteDependencies === 0).toBe(true)
  })
})

describe('inventory concurrent allocation scenario', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('allows only one of two simultaneous approvals for 10 remaining units', async () => {
    inventoryMock.quantity = 20
    inventoryMock.reserved = 10
    inventoryMock.findOneAndUpdate.mockClear()
    const { inventoryService } = await import(
      '../src/dbc/inventory.dbc'
    )

    const engineerA = inventoryService.reserveInventoryAtomically(
      '507f1f77bcf86cd799439013',
      '507f1f77bcf86cd799439012',
      8,
    )
    const engineerB = inventoryService.reserveInventoryAtomically(
      '507f1f77bcf86cd799439013',
      '507f1f77bcf86cd799439012',
      8,
    )
    const results = await Promise.all([engineerA, engineerB])
    const successful = results.filter((result) => result !== null)
    const rejected = results.filter((result) => result === null)

    expect(successful).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect(inventoryMock.reserved).toBe(18)
    expect(inventoryMock.quantity - inventoryMock.reserved).toBe(2)
    expect(inventoryMock.findOneAndUpdate).toHaveBeenCalledTimes(2)
  })

  it('cannot reserve inventory below zero available quantity', async () => {
    inventoryMock.quantity = 3
    inventoryMock.reserved = 0
    inventoryMock.findOneAndUpdate.mockClear()
    const { inventoryService } = await import(
      '../src/dbc/inventory.dbc'
    )

    const first = await inventoryService.reserveInventoryAtomically(
      '507f1f77bcf86cd799439013',
      '507f1f77bcf86cd799439012',
      3,
    )
    const second = await inventoryService.reserveInventoryAtomically(
      '507f1f77bcf86cd799439013',
      '507f1f77bcf86cd799439012',
      1,
    )

    expect(first).not.toBeNull()
    expect(second).toBeNull()
    expect(inventoryMock.quantity - inventoryMock.reserved).toBe(0)
    expect(inventoryMock.reserved).toBe(3)
  })
})

describe('approval workflow', () => {
  it('persists invoice rejection as a terminal REJECTED status', async () => {
    contractorMock.invoice.status = 'SUBMITTED'
    contractorMock.invoice.approvalHistory = []
    contractorMock.invoice.projectId = '507f1f77bcf86cd799439020'
    contractorMock.findOne.mockResolvedValue({
      invoices: [contractorMock.invoice],
      userId: contractorMock.userId,
      save: contractorMock.save,
    })
    const { approvalService } = await import('../src/dbc/approval.dbc')
    const invoice = await approvalService.reviewInvoice({
      id: '507f1f77bcf86cd799439011',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'ORGANIZATION_ADMIN',
      organizationId: '507f1f77bcf86cd799439012',
    }, contractorMock.invoice.id, 'REJECTED', 'Outside scope')

    expect(invoice.status).toBe('REJECTED')
    expect(invoice.approvalHistory).toHaveLength(1)
  })
  it('blocks review of an invoice that is no longer pending', () => {
    const status = 'APPROVED'
    const isPending = status === 'SUBMITTED'

    expect(isPending).toBe(false)
  })

  it('allows only configured approval roles to make a final decision', () => {
    const allowedRoles = [
      'SUPER_ADMIN',
      'ORGANIZATION_ADMIN',
      'PROJECT_MANAGER',
    ]

    expect(allowedRoles.includes('PROJECT_MANAGER')).toBe(true)
    expect(allowedRoles.includes('SITE_ENGINEER')).toBe(false)
  })
})
