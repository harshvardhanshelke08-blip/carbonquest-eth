/**
 * CarbonQuest Authentication & Authorization Middleware
 * Milestone 6 - Role-Based Access Control (RBAC) & JWT Verification
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import prisma from '../db/prisma';
import config from '../config/env';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

// Extend Express Request declaration
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Validates JWT Bearer token on incoming requests
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'MISSING_TOKEN',
        message: 'Authentication required. Please provide a valid Bearer token in Authorization header.',
      },
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthUser;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    };
    next();
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Access token is invalid or expired. Please re-authenticate.',
      },
    });
  }
}

/**
 * Optional token authentication: If Authorization header is provided, verifies it and attaches req.user.
 * If not provided or invalid, continues without error.
 */
export function optionalAuthenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthUser;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    };
  } catch {
    // Continue without req.user
  }
  next();
}

/**
 * Restricts route access to specific role(s)
 * Strictly revalidates permissions against the database in real time.
 * If an admin revokes a user's role, the revocation takes effect immediately.
 */
export function requireRole(allowedRoles: Role | Role[]) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User authentication required.',
        },
      });
    }

    try {
      // Revalidate user role against live database to enforce instant role revocation
      const dbUser = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, role: true },
      });

      if (!dbUser) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User account no longer exists.',
          },
        });
      }

      // Update in-memory user role with the live DB state
      req.user.role = dbUser.role;

      if (!roles.includes(dbUser.role)) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN_ROLE',
            message: `Access denied. Requires role: ${roles.join(' or ')}. Your current role is: ${dbUser.role}.`,
          },
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
