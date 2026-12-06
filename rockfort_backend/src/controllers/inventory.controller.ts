import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { inventoryService } from '../dbc/inventory.dbc.js'
import { isOneOf, isOptionalString, isRecord, isString, isNumber } from '../utils/validation.js'

type MaterialInput = Parameters<typeof inventoryService.createMaterial>[1]
type RequestInput = Parameters<typeof inventoryService.requestMaterial>[1]

function getMaterialInput(body: unknown): MaterialInput | null {
  if (!isRecord(body)) return null
  const { name, sku, unit, quantity } = body
  if (
    !isString(name, 2, 160)
    || !isString(sku, 1, 80)
    || !isString(unit, 1, 40)
    || !isNumber(quantity, 0)
  ) {
    return null
  }
  return {
    name: name.trim(),
    sku: sku.trim(),
    unit: unit.trim(),
    quantity,
  }
}

function getRequestInput(body: unknown): RequestInput | null {
  if (!isRecord(body)) return null
  const { projectId, materialId, quantity, idempotencyKey } = body
  if (
    !isString(projectId, 1)
    || !isString(materialId, 1)
    || !isNumber(quantity, Number.MIN_VALUE)
    || !isString(idempotencyKey, 8, 120)
  ) {
    return null
  }
  return {
    projectId: projectId.trim(),
    materialId: materialId.trim(),
    quantity,
    idempotencyKey: idempotencyKey.trim(),
  }
}

function getReviewInput(body: unknown) {
  if (!isRecord(body)) return null
  const { decision, comment } = body
  if (
    !isOneOf(decision, ['APPROVED', 'REJECTED'])
    || !isOptionalString(comment, 2000)
  ) {
    return null
  }
  return { decision, comment: comment?.trim() }
}

// @desc List inventory materials
// @route GET /api/inventory/materials
// @access Private
export async function getMaterials(req: AuthRequest, res: Response) {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined
  const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined
  const sortOrder = req.query.sortOrder === 'desc' ? 'desc' as const : 'asc' as const
  const page = Number(req.query.page) || 1
  const limit = Number(req.query.limit) || 20
  const result = await inventoryService.listMaterials(req.user, {
    search,
    sortBy,
    sortOrder,
    page,
    limit,
  })
  return res.status(200).json(result)
}

// @desc Add a material to inventory
// @route POST /api/inventory/materials
// @access Private - Admin or Project Manager
export async function addMaterial(req: AuthRequest, res: Response) {
  const input = getMaterialInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid material data' })

  try {
    const material = await inventoryService.createMaterial(req.user, input)
    return res.status(201).json({ material })
  } catch {
    return res.status(500).json({ message: 'Could not create material' })
  }
}

// @desc Adjust material stock
// @route PATCH /api/inventory/materials/:id/adjust
// @access Private - Admin, Project Manager, or Site Engineer
export async function adjustMaterial(req: AuthRequest, res: Response) {
  const body: unknown = req.body
  if (!isRecord(body) || !isNumber(body.adjustment) || !isString(body.idempotencyKey, 8, 120)) {
    return res.status(400).json({ message: 'Adjustment is required' })
  }

  try {
    const materialId = typeof req.params.id === 'string' ? req.params.id : ''
    const material = await inventoryService.adjustStock(
      req.user,
      materialId,
      body.adjustment,
      body.idempotencyKey.trim(),
    )
    return res.status(200).json({ material })
  } catch (error) {
    if (error instanceof Error && (error.message === 'NOT_PENDING' || error.message === 'FORBIDDEN')) {
      return res.status(409).json({ message: 'Material request is no longer pending or you cannot review it' })
    }
    if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
      return res.status(409).json({ message: 'Stock adjustment would create negative inventory' })
    }
    if (error instanceof Error && error.message === 'DUPLICATE_MOVEMENT') {
      return res.status(409).json({ message: 'Duplicate stock movement' })
    }
    return res.status(500).json({ message: 'Could not adjust stock' })
  }
}

// @desc List material requests
// @route GET /api/inventory/requests
// @access Private
export async function getMaterialRequests(req: AuthRequest, res: Response) {
  const requests = await inventoryService.listMaterialRequests(req.user)
  return res.status(200).json({ requests })
}

// @desc Request inventory for a project
// @route POST /api/inventory/requests
// @access Private - Site Engineer
export async function requestInventory(req: AuthRequest, res: Response) {
  const input = getRequestInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid material request' })

  try {
    const request = await inventoryService.requestMaterial(req.user, input)
    return res.status(201).json({ request })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'DUPLICATE_REQUEST') return res.status(409).json({ message: 'Duplicate material request' })
      if (error.message === 'PROJECT_NOT_FOUND') return res.status(404).json({ message: 'Project not found' })
      if (error.message === 'MATERIAL_NOT_FOUND') return res.status(404).json({ message: 'Material not found' })
    }
    return res.status(500).json({ message: 'Could not request material' })
  }
}

// @desc Approve or reject a material request
// @route PATCH /api/inventory/requests/:id/review
// @access Private - Admin or Project Manager
export async function reviewRequest(req: AuthRequest, res: Response) {
  const input = getReviewInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid approval decision' })

  try {
    const requestId = typeof req.params.id === 'string' ? req.params.id : ''
    const request = await inventoryService.reviewMaterialRequest(
      req.user,
      requestId,
      input.decision,
      input.comment,
    )
    return res.status(200).json({ request })
  } catch (error) {
    if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
      return res.status(409).json({ message: 'Not enough available inventory' })
    }
    return res.status(404).json({ message: 'Pending material request not found' })
  }
}
