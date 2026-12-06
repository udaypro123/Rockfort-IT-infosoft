import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('../src/dbc/notification.dbc.js', () => ({
  notificationService: {
    createActivity: vi.fn().mockResolvedValue(undefined),
    createNotification: vi.fn().mockResolvedValue(undefined),
  },
}))

const integrationUri =
  process.env.MONGODB_INTEGRATION_URI
  ?? 'mongodb://127.0.0.1:27017/rockfort_inventory_integration'

describe('real MongoDB inventory concurrency', () => {
  beforeAll(async () => {
    await mongoose.connect(integrationUri)
  })

  afterAll(async () => {
    await mongoose.disconnect()
  })

  it('allows only one of two simultaneous approvals to reserve stock', async () => {
    const { Material } = await import('../src/models/inventory.model.js')
    const { MaterialRequest } = await import('../src/models/material-request.model.js')
    const { StockMovement } = await import('../src/models/stock-movement.model.js')
    const { Project } = await import('../src/models/project.model.js')
    const { inventoryService } = await import('../src/dbc/inventory.dbc.js')

    await Promise.all([
      Material.deleteMany({}),
      MaterialRequest.deleteMany({}),
      StockMovement.deleteMany({}),
      Project.deleteMany({}),
    ])

    const organizationId = new mongoose.Types.ObjectId()
    const engineerId = new mongoose.Types.ObjectId()
    const reviewerId = new mongoose.Types.ObjectId()
    const project = await Project.create({
      organizationId,
      name: 'Concurrency test project',
      location: 'Test site',
      startDate: new Date(),
      expectedCompletionDate: new Date(Date.now() + 86400000),
      team: [reviewerId],
    })

    const material = await Material.create({
      organizationId,
      name: 'Concrete',
      sku: `CONC-${Date.now()}`,
      unit: 'bags',
      quantity: 10,
      reserved: 0,
    })
    const request = await MaterialRequest.create({
      organizationId,
      projectId: project.id,
      engineerId,
      materialId: material.id,
      quantity: 8,
      status: 'PENDING',
      idempotencyKey: `concurrent-${Date.now()}`,
    })
    const actor = {
      id: reviewerId.toString(),
      name: 'Reviewer',
      email: 'reviewer@example.com',
      role: 'PROJECT_MANAGER' as const,
      organizationId: organizationId.toString(),
    }

    const results = await Promise.allSettled([
      inventoryService.reviewMaterialRequest(actor, request.id, 'APPROVED', 'First reviewer'),
      inventoryService.reviewMaterialRequest(actor, request.id, 'APPROVED', 'Second reviewer'),
    ])

    const fulfilled = results.filter((result) => result.status === 'fulfilled')
    const rejected = results.filter((result) => result.status === 'rejected')

    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)

    const savedMaterial = await Material.findById(material.id).lean()
    const savedRequest = await MaterialRequest.findById(request.id).lean()
    expect(savedMaterial?.reserved).toBe(8)
    expect(savedMaterial?.quantity).toBe(10)
    expect(savedRequest?.status).toBe('APPROVED')
    expect(savedRequest?.approvalHistory).toHaveLength(1)

    await expect(
      inventoryService.reviewMaterialRequest(actor, request.id, 'APPROVED', 'Duplicate'),
    ).rejects.toThrow()
  })
})
