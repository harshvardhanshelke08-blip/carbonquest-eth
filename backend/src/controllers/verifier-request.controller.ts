/**
 * CarbonQuest Verifier Request & Invitation Controller
 * Handles user applications to become verifiers and invitation acceptances.
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Role, RequestStatus, InvitationStatus } from '@prisma/client';
import prisma from '../db/prisma';
import { logAuditEvent } from '../services/audit.service';
import blockchainService from '../services/blockchain.service';

const CreateVerifierRequestSchema = z.object({
  reason: z.string().min(10, 'Please provide a detailed reason of at least 10 characters explaining your environmental credentials or audit intent.'),
  walletAddress: z.string().optional().nullable(),
});

const AcceptInvitationSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
});

/**
 * POST /api/verifier-requests
 * Allows an authenticated USER to submit a request for verifier authorization.
 * Submitting a request NEVER automatically grants verifier permissions.
 */
export async function createVerifierRequest(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    // Role check: If user is already VERIFIER or ADMIN, reject
    if (req.user.role === Role.VERIFIER || req.user.role === Role.ADMIN) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'ALREADY_AUTHORIZED',
          message: `You are already authorized with role: ${req.user.role}.`,
        },
      });
    }

    const { reason, walletAddress } = CreateVerifierRequestSchema.parse(req.body);

    // Check for an existing PENDING request
    const existingPending = await prisma.verifierRequest.findFirst({
      where: {
        userId: req.user.id,
        status: RequestStatus.PENDING,
      },
    });

    if (existingPending) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'PENDING_REQUEST_EXISTS',
          message: 'You already have a pending verifier access request under administrator review.',
        },
      });
    }

    // Fetch user's current wallet if not explicitly provided
    let effectiveWallet = walletAddress;
    if (!effectiveWallet) {
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { walletAddress: true },
      });
      effectiveWallet = user?.walletAddress || null;
    }

    const request = await prisma.verifierRequest.create({
      data: {
        userId: req.user.id,
        reason: reason.trim(),
        walletAddress: effectiveWallet,
        status: RequestStatus.PENDING,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true, walletAddress: true },
        },
      },
    });

    // Record audit log
    await logAuditEvent({
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'VERIFIER_REQUEST_CREATED',
      targetId: request.id,
      targetType: 'VERIFIER_REQUEST',
      newState: 'PENDING',
      reason: reason.trim(),
    });

    res.status(201).json({
      success: true,
      message: 'Verifier access request submitted successfully. It will be reviewed by the administrator.',
      data: request,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/verifier-requests/my
 * Returns the authenticated user's own verifier requests (IDOR protected).
 */
export async function getMyVerifierRequests(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    const requests = await prisma.verifierRequest.findMany({
      where: { userId: req.user.id },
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
 * POST /api/verifier-requests/:id/cancel
 * Allows a user to cancel their own pending request (IDOR protected).
 */
export async function cancelVerifierRequest(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    const { id } = req.params;

    const request = await prisma.verifierRequest.findUnique({
      where: { id },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        error: { code: 'REQUEST_NOT_FOUND', message: 'Verifier request not found' },
      });
    }

    // IDOR Protection: Must be the owner of the request
    if (request.userId !== req.user.id && req.user.role !== Role.ADMIN) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only cancel your own requests.' },
      });
    }

    if (request.status !== RequestStatus.PENDING) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CANNOT_CANCEL',
          message: `Cannot cancel a request that is already ${request.status}.`,
        },
      });
    }

    const updated = await prisma.verifierRequest.update({
      where: { id },
      data: { status: RequestStatus.CANCELLED },
    });

    await logAuditEvent({
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      action: 'VERIFIER_REQUEST_CANCELLED',
      targetId: id,
      targetType: 'VERIFIER_REQUEST',
      previousState: 'PENDING',
      newState: 'CANCELLED',
    });

    res.json({
      success: true,
      message: 'Verifier access request has been cancelled.',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/verifier-invitations/accept
 * Allows an invited user to accept their verifier invitation token.
 */
export async function acceptVerifierInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    const { token } = AcceptInvitationSchema.parse(req.body);

    const invitation = await prisma.verifierInvitation.findUnique({
      where: { token },
      include: { invitedUser: true },
    });

    if (!invitation) {
      return res.status(404).json({
        success: false,
        error: { code: 'INVALID_INVITATION', message: 'Invitation token is invalid or does not exist.' },
      });
    }

    // Must be intended account (IDOR & Impersonation Protection)
    if (invitation.invitedUserId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'WRONG_ACCOUNT',
          message: 'This invitation was issued to a different user account.',
        },
      });
    }

    // Status check
    if (invitation.status !== InvitationStatus.PENDING) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVITATION_NOT_PENDING',
          message: `This invitation is already ${invitation.status}.`,
        },
      });
    }

    // Expiry check
    if (new Date() > invitation.expiresAt) {
      await prisma.verifierInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      return res.status(410).json({
        success: false,
        error: {
          code: 'INVITATION_EXPIRED',
          message: 'This verifier invitation has expired. Please contact the administrator for a new invitation.',
        },
      });
    }

    // Mark invitation accepted
    await prisma.verifierInvitation.update({
      where: { id: invitation.id },
      data: {
        status: InvitationStatus.ACCEPTED,
        acceptedAt: new Date(),
      },
    });

    // Promote user to VERIFIER
    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: { role: Role.VERIFIER },
      select: { id: true, name: true, email: true, role: true, walletAddress: true },
    });

    // Attempt on-chain authorization if wallet is linked
    let onChainTx: string | null = null;
    if (updatedUser.walletAddress) {
      const onChainRes = await blockchainService.authorizeVerifierOnChain(updatedUser.walletAddress);
      onChainTx = onChainRes.transactionHash;
    }

    // Record audit event
    await logAuditEvent({
      actorId: req.user.id,
      actorEmail: req.user.email,
      actorRole: Role.VERIFIER,
      action: 'VERIFIER_INVITATION_ACCEPTED',
      targetId: invitation.id,
      targetType: 'INVITATION',
      previousState: 'USER',
      newState: 'VERIFIER',
      txHash: onChainTx,
    });

    res.json({
      success: true,
      message: 'Invitation accepted! Your account has been authorized as a VERIFIER.',
      user: updatedUser,
      onChainTx,
    });
  } catch (error) {
    next(error);
  }
}
