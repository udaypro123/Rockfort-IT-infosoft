import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { approvalService } from '../dbc/approval.dbc.js'
import { contractorService } from '../dbc/contractor.dbc.js'
import { isOneOf, isOptionalString, isRecord, isString, isStringArray, isNumber } from '../utils/validation.js'

type ContractorInput = Parameters<typeof contractorService.createContractor>[1]

function getContractorInput(body: unknown): ContractorInput | null {
  if (!isRecord(body)) return null
  const {
    userId,
    companyName,
    specialization,
    contactPhone,
    assignedProjects,
    agreedCosts,
  } = body
  if (
    !isString(userId, 1)
    || !isString(companyName, 2, 160)
    || !isOptionalString(specialization, 160)
    || !isOptionalString(contactPhone, 40)
    || (assignedProjects !== undefined && !isStringArray(assignedProjects))
    || (agreedCosts !== undefined && !Array.isArray(agreedCosts))
  ) {
    return null
  }

  const parsedCosts: NonNullable<ContractorInput['agreedCosts']> = []
  for (const cost of Array.isArray(agreedCosts) ? agreedCosts : []) {
    if (!isRecord(cost) || !isString(cost.projectId, 1) || !isNumber(cost.amount, 0)) {
      return null
    }
    parsedCosts.push({ projectId: cost.projectId.trim(), amount: cost.amount })
  }

  return {
    userId: userId.trim(),
    companyName: companyName.trim(),
    specialization: specialization?.trim(),
    contactPhone: contactPhone?.trim(),
    assignedProjects,
    agreedCosts: agreedCosts === undefined ? undefined : parsedCosts,
  }
}

function getProgressInput(body: unknown) {
  if (!isRecord(body)) return null
  const { projectId, percentComplete, note } = body
  if (
    !isString(projectId, 1)
    || !isNumber(percentComplete, 0, 100)
    || !isOptionalString(note, 2000)
  ) {
    return null
  }
  return {
    projectId: projectId.trim(),
    percentComplete,
    note: note?.trim(),
  }
}

function getInvoiceInput(body: unknown) {
  if (!isRecord(body)) return null
  const { projectId, amount } = body
  if (!isString(projectId, 1) || !isNumber(amount, 0)) return null
  return { projectId: projectId.trim(), amount }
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

// @desc List contractors visible to the signed-in user
// @route GET /api/contractors
// @access Private
export async function getContractors(req: AuthRequest, res: Response) {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined
  const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined
  const sortOrder = req.query.sortOrder === 'asc' ? 'asc' as const : 'desc' as const
  const page = Number(req.query.page) || 1
  const limit = Number(req.query.limit) || 20
  const result = await contractorService.listContractors(req.user, {
    search,
    sortBy,
    sortOrder,
    page,
    limit,
  })
  return res.status(200).json(result)
}

// @desc Add a contractor profile
// @route POST /api/contractors
// @access Private - Admin or Project Manager
export async function addContractor(req: AuthRequest, res: Response) {
  const input = getContractorInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid contractor data' })

  try {
    const contractor = await contractorService.createContractor(req.user, input)
    return res.status(201).json({ contractor })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'CONTRACTOR_USER_NOT_FOUND') return res.status(400).json({ message: 'User must be a contractor in this organization' })
      if (error.message === 'PROJECT_OUTSIDE_ORGANIZATION') return res.status(400).json({ message: 'Assigned project is outside this organization' })
    }
    return res.status(500).json({ message: 'Could not create contractor profile' })
  }
}

// @desc Submit contractor progress for an assigned project
// @route POST /api/contractors/progress
// @access Private - Contractor
export async function addProgress(req: AuthRequest, res: Response) {
  const input = getProgressInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid progress data' })

  try {
    const contractor = await contractorService.submitProgress(req.user, input)
    return res.status(201).json({ contractor })
  } catch (error) {
    if (error instanceof Error && error.message === 'PROJECT_NOT_ASSIGNED') {
      return res.status(403).json({ message: 'Project is not assigned to this contractor' })
    }
    return res.status(500).json({ message: 'Could not submit progress' })
  }
}

// @desc Submit an invoice for an assigned project
// @route POST /api/contractors/invoices
// @access Private - Contractor
export async function addInvoice(req: AuthRequest, res: Response) {
  const input = getInvoiceInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid invoice data' })

  try {
    const contractor = await contractorService.submitInvoice(req.user, input)
    return res.status(201).json({ contractor })
  } catch (error) {
    if (error instanceof Error && error.message === 'PROJECT_NOT_ASSIGNED') {
      return res.status(403).json({ message: 'Project is not assigned to this contractor' })
    }
    return res.status(500).json({ message: 'Could not submit invoice' })
  }
}

// @desc Approve or reject a contractor invoice
// @route PATCH /api/contractors/invoices/:invoiceId/review
// @access Private - Admin or Project Manager
export async function reviewContractorInvoice(req: AuthRequest, res: Response) {
  const input = getReviewInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid invoice review' })

  try {
    const invoiceId = typeof req.params.invoiceId === 'string' ? req.params.invoiceId : ''
    const invoice = await approvalService.reviewInvoice(
      req.user,
      invoiceId,
      input.decision,
      input.comment,
    )
    return res.status(200).json({ invoice })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_PENDING') {
      return res.status(409).json({ message: 'Invoice approval stage is already final' })
    }
    return res.status(404).json({ message: 'Invoice not found' })
  }
}
