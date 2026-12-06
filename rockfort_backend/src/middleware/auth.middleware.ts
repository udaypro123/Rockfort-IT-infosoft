import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User, type UserRole } from '../models/user.model.js'

export interface AuthRequest extends Request {
  user?: {
    id: string
    name: string
    email: string
    role: UserRole
    organizationId: string | null
  }
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authorization = req.headers.authorization
  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  try {
    const payload = jwt.verify(authorization.slice(7), env.JWT_SECRET) as {
      sub: string
    }
    const user = await User.findById(payload.sub)
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Account is not active' })
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId?.toString() ?? null,
    }
    return next()
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' })
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission for this action' })
    }
    return next()
  }
}
