/**
 * CarbonQuest Audit Logging Service
 * Records tamper-evident audit history of all security, governance, and verification actions.
 */

import prisma from '../db/prisma';
import { Role } from '@prisma/client';

export interface CreateAuditLogParams {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: Role | null;
  action: string;
  targetId?: string | null;
  targetType?: string | null;
  previousState?: string | null;
  newState?: string | null;
  reason?: string | null;
  txHash?: string | null;
  ipAddress?: string | null;
}

export async function logAuditEvent(params: CreateAuditLogParams) {
  try {
    return await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        actorEmail: params.actorEmail || null,
        actorRole: params.actorRole || null,
        action: params.action,
        targetId: params.targetId || null,
        targetType: params.targetType || null,
        previousState: params.previousState || null,
        newState: params.newState || null,
        reason: params.reason || null,
        txHash: params.txHash || null,
        ipAddress: params.ipAddress || null,
      },
    });
  } catch (err: any) {
    console.error('[AuditService] Failed to record audit log:', err.message);
    return null;
  }
}

export async function getAuditLogs(options?: {
  limit?: number;
  offset?: number;
  action?: string;
  targetId?: string;
}) {
  const limit = options?.limit || 50;
  const offset = options?.offset || 0;

  const where: any = {};
  if (options?.action) where.action = options.action;
  if (options?.targetId) where.targetId = options.targetId;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total, limit, offset };
}
