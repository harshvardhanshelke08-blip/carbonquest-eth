/**
 * CarbonQuest Administrator Controller
 * Milestone 10 - Administrative Monitoring, User/Verifier RBAC, and Blockchain Auditing
 * Milestone 11 - Features 2, 5, 6: Configurable Voting Thresholds, Fraud Investigation & Revocation
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { Role, ActivityStatus, BlockchainStatus, RequestStatus, InvitationStatus } from '@prisma/client';
import prisma from '../db/prisma';
import { blockchainService } from '../services/blockchain.service';
import { logAuditEvent, getAuditLogs } from '../services/audit.service';
import {
  getVotingConfig,
  updateVotingConfig,
  initiateFraudInvestigation,
  revokeActivityForFraud,
} from '../services/voting.service';

const UpdateUserRoleSchema = z.object({
  role: z.enum(['USER', 'VERIFIER', 'ADMIN']),
});

const RemoveVerifierSchema = z.object({
  reason: z.string().min(5, 'Removal reason (minimum 5 characters) is required.'),
});

const RejectRequestSchema = z.object({
  reason: z.string().min(5, 'Rejection reason (minimum 5 characters) is required.'),
});

const SendInvitationSchema = z.object({
  userId: z.string().optional(),
  email: z.string().email().optional(),
});

const RevokeApprovalSchema = z.object({
  reason: z.string().min(5, 'A meaningful revocation reason (minimum 5 characters) is mandatory.'),
});

const InvestigateSchema = z.object({
  reason: z.string().min(5, 'An investigation reason (minimum 5 characters) is mandatory.'),
  evidenceUrl: z.string().optional().nullable(),
});

const VotingConfigSchema = z.object({
  minApprovalsRequired: z.number().int().min(1, 'Minimum approvals must be at least 1'),
  totalAssignedVerifiers: z.number().int().min(1, 'Total assigned verifiers must be at least 1'),
});

/**
 * GET /api/admin/users
 * Returns list of all registered users with their roles, activity counts, and wallet status.
 */
export async function getAdminUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        walletAddress: true,
        createdAt: true,
        _count: {
          select: {
            activities: true,
            verifications: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      count: users.length,
      data: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        walletAddress: u.walletAddress,
        createdAt: u.createdAt,
        activitiesCount: u._count.activities,
        verificationsCount: u._count.verifications,
      })),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/users/:id/role
 * Promotes or demotes user role. Only administrators can authorize or revoke verifier permissions.
 */
export async function updateUserRole(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { role } = UpdateUserRoleSchema.parse(req.body);

    const targetUser = await prisma.user.findUnique({
      where: { id },
    });

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: `User with ID ${id} not found.` },
      });
    }

    // Safety guard: Prevent demoting the last remaining administrator
    if (targetUser.role === Role.ADMIN && role !== Role.ADMIN) {
      const adminCount = await prisma.user.count({ where: { role: Role.ADMIN } });
      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'CANNOT_DEMOTE_LAST_ADMIN',
            message: 'Cannot demote the last administrator in the registry.',
          },
        });
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role: role as Role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        walletAddress: true,
      },
    });

    res.json({
      success: true,
      message: `User role successfully updated to ${role}.`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/verifiers
 * Lists all active verifiers and their verification track record.
 */
export async function getAdminVerifiers(req: Request, res: Response, next: NextFunction) {
  try {
    const verifiers = await prisma.user.findMany({
      where: { role: Role.VERIFIER },
      select: {
        id: true,
        name: true,
        email: true,
        walletAddress: true,
        createdAt: true,
        verifications: {
          select: {
            id: true,
            decision: true,
            verifiedAt: true,
          },
        },
      },
    });

    const data = verifiers.map((v) => {
      const approvedCount = v.verifications.filter((x) => x.decision === 'APPROVED').length;
      const rejectedCount = v.verifications.filter((x) => x.decision === 'REJECTED').length;
      return {
        id: v.id,
        name: v.name,
        email: v.email,
        walletAddress: v.walletAddress,
        createdAt: v.createdAt,
        totalAudits: v.verifications.length,
        approvedCount,
        rejectedCount,
      };
    });

    res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/activities
 * Comprehensive environmental activity registry monitoring.
 */
export async function getAdminActivities(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, category, blockchainStatus } = req.query;

    const whereClause: any = {};
    if (status && typeof status === 'string') {
      whereClause.status = status as ActivityStatus;
    }
    if (category && typeof category === 'string') {
      whereClause.category = category;
    }
    if (blockchainStatus && typeof blockchainStatus === 'string') {
      whereClause.blockchainStatus = blockchainStatus as BlockchainStatus;
    }

    const activities = await prisma.activity.findMany({
      where: whereClause,
      include: {
        user: { select: { id: true, name: true, email: true } },
        verifications: {
          include: {
            verifier: { select: { id: true, name: true, email: true } },
          },
          orderBy: { verifiedAt: 'desc' },
        },
        appeals: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      count: activities.length,
      data: activities,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/verifications
 * Comprehensive verification audit log history.
 */
export async function getAdminVerifications(req: Request, res: Response, next: NextFunction) {
  try {
    const verifications = await prisma.verification.findMany({
      include: {
        verifier: { select: { id: true, name: true, email: true, walletAddress: true } },
        activity: {
          select: {
            id: true,
            title: true,
            category: true,
            status: true,
            blockchainStatus: true,
            transactionHash: true,
            isRevoked: true,
          },
        },
      },
      orderBy: { verifiedAt: 'desc' },
    });

    res.json({
      success: true,
      count: verifications.length,
      data: verifications,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/blockchain/audit
 * System-wide blockchain health, signer status, and transaction audit information.
 */
export async function getAdminBlockchainAudit(req: Request, res: Response, next: NextFunction) {
  try {
    const signerStatus = await blockchainService.checkSignerStatus();

    const [
      totalActivities,
      confirmedCount,
      pendingCount,
      failedCount,
      notSubmittedCount,
      confirmedActivities,
    ] = await Promise.all([
      prisma.activity.count(),
      prisma.activity.count({ where: { blockchainStatus: BlockchainStatus.CONFIRMED } }),
      prisma.activity.count({ where: { blockchainStatus: BlockchainStatus.PENDING } }),
      prisma.activity.count({ where: { blockchainStatus: BlockchainStatus.FAILED } }),
      prisma.activity.count({ where: { blockchainStatus: BlockchainStatus.NOT_SUBMITTED } }),
      prisma.activity.findMany({
        where: { transactionHash: { not: null } },
        select: {
          id: true,
          title: true,
          transactionHash: true,
          blockNumber: true,
          blockchainConfirmedAt: true,
          contractAddress: true,
        },
        orderBy: { blockchainConfirmedAt: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      data: {
        contract: {
          name: 'CarbonQuestRegistry',
          address: signerStatus.contractAddress,
          chainId: signerStatus.chainId,
          hasBytecode: signerStatus.hasBytecode,
          administratorAddress: '0x21645a744D4cdacE2946B6047c2Acf2bd216313b',
        },
        signer: {
          address: signerStatus.signerAddress,
          balanceEth: signerStatus.balanceEth,
          isAuthorizedVerifier: signerStatus.isAuthorizedVerifier,
          authorizationStatus: signerStatus.isAuthorizedVerifier
            ? 'AUTHORIZED_VERIFIER'
            : 'PENDING_ADMIN_AUTHORIZATION',
        },
        statistics: {
          totalActivities,
          confirmedCount,
          pendingCount,
          failedCount,
          notSubmittedCount,
        },
        recentTransactions: confirmedActivities,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/config/voting
 * Retrieves configurable majority voting settings (Feature 2).
 */
export async function getAdminVotingConfig(_req: Request, res: Response, next: NextFunction) {
  try {
    const config = await getVotingConfig();
    res.json({
      success: true,
      data: config,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/config/voting
 * Updates configurable majority voting settings (Feature 2).
 */
export async function updateAdminVotingConfig(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = VotingConfigSchema.parse(req.body);
    const updated = await updateVotingConfig(
      validated.minApprovalsRequired,
      validated.totalAssignedVerifiers
    );
    res.json({
      success: true,
      message: 'Majority voting configuration updated successfully.',
      data: updated,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_CONFIG', message: error.message },
    });
  }
}

/**
 * POST /api/admin/activities/:id/investigate
 * Initiates a fraud investigation on an activity (Feature 6).
 */
export async function adminInitiateInvestigation(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { reason, evidenceUrl } = InvestigateSchema.parse(req.body);

    const activity = await initiateFraudInvestigation({
      activityId: id,
      adminId: req.user!.id,
      reason,
      evidenceUrl,
    });

    res.json({
      success: true,
      message: 'Fraud investigation successfully initiated.',
      data: activity,
    });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'INVESTIGATION_ERROR', message: error.message },
      });
    }
    next(error);
  }
}

/**
 * POST /api/admin/activities/:id/revoke
 * Confirms fraud and revokes approval, executing on-chain contract revocation and logging audit trail (Feature 6).
 */
export async function adminRevokeFraud(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { reason } = RevokeApprovalSchema.parse(req.body);

    const result = await revokeActivityForFraud({
      activityId: id,
      adminId: req.user!.id,
      reason,
    });

    res.json({
      success: true,
      message: 'Activity approval has been revoked due to confirmed fraud. Permanent audit log created.',
      data: {
        activity: result.activity,
        auditRecord: result.auditRecord,
        onChainRevocation: result.onChainRevocation,
      },
    });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'REVOCATION_ERROR', message: error.message },
      });
    }
    next(error);
  }
}

/**
 * POST /api/admin/activities/:id/revoke-approval
 * Alias for backward compatibility.
 */
export async function adminRevokeActivity(req: Request, res: Response, next: NextFunction) {
  return adminRevokeFraud(req, res, next);
}

/**
 * GET /api/admin/verifier-requests
 * Lists all verifier access requests with applicant information.
 */
export async function getAdminVerifierRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const { status } = req.query;
    const where: any = {};
    if (status && typeof status === 'string') {
      where.status = status as RequestStatus;
    }

    const requests = await prisma.verifierRequest.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true, walletAddress: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/verifier-requests/:id/approve
 * Approves a verifier request and promotes the user to VERIFIER.
 */
export async function approveVerifierRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const request = await prisma.verifierRequest.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        error: { code: 'REQUEST_NOT_FOUND', message: 'Verifier request not found' },
      });
    }

    if (request.status !== RequestStatus.PENDING) {
      return res.status(400).json({
        success: false,
        error: { code: 'ALREADY_PROCESSED', message: `Request is already ${request.status}` },
      });
    }

    // Update request
    const updatedRequest = await prisma.verifierRequest.update({
      where: { id },
      data: {
        status: RequestStatus.APPROVED,
        reviewedByUserId: req.user!.id,
        reviewedAt: new Date(),
      },
    });

    // Promote user to VERIFIER
    const updatedUser = await prisma.user.update({
      where: { id: request.userId },
      data: { role: Role.VERIFIER },
      select: { id: true, name: true, email: true, role: true, walletAddress: true },
    });

    // Attempt on-chain authorization if wallet is attached
    let onChainTx: string | null = null;
    const targetWallet = request.walletAddress || updatedUser.walletAddress;
    if (targetWallet) {
      const bcRes = await blockchainService.authorizeVerifierOnChain(targetWallet);
      onChainTx = bcRes.transactionHash;
    }

    // Record audit event
    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'VERIFIER_REQUEST_APPROVED',
      targetId: request.id,
      targetType: 'VERIFIER_REQUEST',
      previousState: 'USER',
      newState: 'VERIFIER',
      txHash: onChainTx,
    });

    res.json({
      success: true,
      message: `Verifier request approved. ${updatedUser.name} is now an authorized VERIFIER.`,
      data: {
        request: updatedRequest,
        user: updatedUser,
        onChainTx,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/verifier-requests/:id/reject
 * Rejects a verifier request with a mandatory rejection reason.
 */
export async function rejectVerifierRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { reason } = RejectRequestSchema.parse(req.body);

    const request = await prisma.verifierRequest.findUnique({
      where: { id },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        error: { code: 'REQUEST_NOT_FOUND', message: 'Verifier request not found' },
      });
    }

    if (request.status !== RequestStatus.PENDING) {
      return res.status(400).json({
        success: false,
        error: { code: 'ALREADY_PROCESSED', message: `Request is already ${request.status}` },
      });
    }

    const updatedRequest = await prisma.verifierRequest.update({
      where: { id },
      data: {
        status: RequestStatus.REJECTED,
        rejectionReason: reason.trim(),
        reviewedByUserId: req.user!.id,
        reviewedAt: new Date(),
      },
    });

    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'VERIFIER_REQUEST_REJECTED',
      targetId: request.id,
      targetType: 'VERIFIER_REQUEST',
      previousState: 'PENDING',
      newState: 'REJECTED',
      reason: reason.trim(),
    });

    res.json({
      success: true,
      message: 'Verifier access request has been rejected.',
      data: updatedRequest,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/verifiers/:id/remove
 * Admin removes an authorized verifier, demoting to USER and revoking on-chain authorization.
 */
export async function removeVerifier(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { reason } = RemoveVerifierSchema.parse(req.body);

    const targetUser = await prisma.user.findUnique({
      where: { id },
    });

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' },
      });
    }

    if (targetUser.role !== Role.VERIFIER) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NOT_A_VERIFIER',
          message: `User is not a verifier (Current role: ${targetUser.role}).`,
        },
      });
    }

    // Demote to USER
    const updatedUser = await prisma.user.update({
      where: { id },
      data: { role: Role.USER },
      select: { id: true, name: true, email: true, role: true, walletAddress: true },
    });

    // Attempt on-chain revocation if wallet is registered
    let onChainTx: string | null = null;
    let onChainError: string | null = null;
    if (targetUser.walletAddress) {
      const bcRes = await blockchainService.revokeVerifierOnChain(targetUser.walletAddress);
      onChainTx = bcRes.transactionHash;
      if (!bcRes.success && bcRes.error) {
        onChainError = bcRes.error;
      }
    }

    // Record audit event
    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'VERIFIER_REMOVED',
      targetId: id,
      targetType: 'USER',
      previousState: 'VERIFIER',
      newState: 'USER',
      reason: reason.trim(),
      txHash: onChainTx,
    });

    res.json({
      success: true,
      message: `Verifier ${targetUser.name} (${targetUser.email}) has been removed and demoted to USER. Access revoked immediately.`,
      data: {
        user: updatedUser,
        reason: reason.trim(),
        removedBy: req.user!.email,
        timestamp: new Date().toISOString(),
        onChainTx,
        onChainError,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/verifier-invitations
 * Admin sends a secure verifier invitation to an existing registered user.
 */
export async function sendVerifierInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const { userId, email } = SendInvitationSchema.parse(req.body);

    if (!userId && !email) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_IDENTIFIER', message: 'Either userId or email must be provided.' },
      });
    }

    const targetUser = await prisma.user.findFirst({
      where: userId ? { id: userId } : { email: email!.toLowerCase() },
    });

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'No registered user found with that identifier.' },
      });
    }

    if (targetUser.role === Role.VERIFIER || targetUser.role === Role.ADMIN) {
      return res.status(400).json({
        success: false,
        error: { code: 'ALREADY_PRIVILEGED', message: `User already has role ${targetUser.role}.` },
      });
    }

    // Generate secure 32-byte token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days validity

    const invitation = await prisma.verifierInvitation.create({
      data: {
        token,
        invitedUserId: targetUser.id,
        invitedByUserId: req.user!.id,
        expiresAt,
        status: InvitationStatus.PENDING,
      },
      include: {
        invitedUser: { select: { id: true, name: true, email: true } },
      },
    });

    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'VERIFIER_INVITATION_CREATED',
      targetId: invitation.id,
      targetType: 'INVITATION',
      newState: 'PENDING',
      reason: `Invited user ${targetUser.email} to become VERIFIER`,
    });

    res.status(201).json({
      success: true,
      message: `Verifier invitation created for ${targetUser.name} (${targetUser.email}).`,
      data: invitation,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/verifier-invitations
 * Lists all invitations.
 */
export async function getAdminVerifierInvitations(req: Request, res: Response, next: NextFunction) {
  try {
    const invitations = await prisma.verifierInvitation.findMany({
      include: {
        invitedUser: { select: { id: true, name: true, email: true } },
        invitedByUser: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      count: invitations.length,
      data: invitations,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/verifier-invitations/:id
 * Admin cancels / revokes a pending verifier invitation.
 */
export async function revokeVerifierInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const invitation = await prisma.verifierInvitation.findUnique({
      where: { id },
    });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        error: { code: 'INVITATION_NOT_FOUND', message: 'Invitation not found' },
      });
    }

    const updated = await prisma.verifierInvitation.update({
      where: { id },
      data: { status: InvitationStatus.REVOKED },
    });

    await logAuditEvent({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'VERIFIER_INVITATION_REVOKED',
      targetId: id,
      targetType: 'INVITATION',
      previousState: invitation.status,
      newState: 'REVOKED',
    });

    res.json({
      success: true,
      message: 'Invitation has been revoked.',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/audit-logs
 * Retrieves immutable audit history logs.
 */
export async function getAdminAuditLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    const action = req.query.action as string | undefined;

    const result = await getAuditLogs({ limit, offset, action });

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
