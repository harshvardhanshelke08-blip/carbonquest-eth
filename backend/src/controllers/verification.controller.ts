/**
 * CarbonQuest Verification Controller
 * Milestone 6 - Secure Activity Verification System & Atomic Audit Logging
 * Milestone 9 - Backend and Blockchain Integration (Ethereum Sepolia)
 * Milestone 11 - Features 1-6: Multi-Verifier Majority Voting, Mandatory Rejections, Appeals, Audit Trail
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ActivityStatus, VerificationDecision, BlockchainStatus, AppealStatus } from '@prisma/client';
import prisma from '../db/prisma';
import blockchainService from '../services/blockchain.service';
import {
  extractRawEvidenceBytes,
  hashActivityId,
  hashCategory,
  hashEvidenceBytes,
} from '../services/evidenceHasher';
import {
  castVerifierVote,
  calculateVotingTally,
  getVotingConfig,
  createActivityAppeal,
  resolveAppeal,
} from '../services/voting.service';

const RejectSchema = z.object({
  remarks: z
    .string()
    .min(5, 'A meaningful rejection reason of at least 5 characters is mandatory')
    .max(500, 'Rejection reason cannot exceed 500 characters'),
});

const ApproveSchema = z.object({
  remarks: z.string().max(500).optional().nullable(),
  evidenceBase64: z.string().optional().nullable(),
  evidenceImageUrl: z.string().optional().nullable(),
});

const RetryBlockchainSchema = z.object({
  evidenceBase64: z.string().optional().nullable(),
  evidenceImageUrl: z.string().optional().nullable(),
});

const SubmitAppealSchema = z.object({
  reason: z
    .string()
    .min(5, 'Appeal explanation must be at least 5 characters')
    .max(1000, 'Appeal explanation cannot exceed 1000 characters'),
  additionalEvidenceUrl: z.string().optional().nullable(),
  additionalEvidenceBase64: z.string().optional().nullable(),
  isRevocationAppeal: z.boolean().optional(),
});

const ReviewAppealSchema = z.object({
  decision: z.enum(['ACCEPTED', 'REJECTED']),
  notes: z
    .string()
    .min(5, 'Review explanation (minimum 5 characters) is required')
    .max(500),
});

/**
 * GET /api/verification/blockchain/status
 * Retrieves current blockchain connectivity, Sepolia chain ID, and backend signer authorization.
 */
export async function getBlockchainStatus(_req: Request, res: Response, next: NextFunction) {
  try {
    const status = await blockchainService.checkSignerStatus();
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/verification/stats
 * Aggregates verification statistics for dashboard metrics
 */
export async function getVerificationStats(req: Request, res: Response, next: NextFunction) {
  try {
    const [
      pendingCount,
      approvedCount,
      rejectedCount,
      totalCount,
      blockchainConfirmedCount,
      blockchainFailedCount,
      appealsCount,
    ] = await Promise.all([
      prisma.activity.count({ where: { status: ActivityStatus.PENDING } }),
      prisma.activity.count({ where: { status: ActivityStatus.APPROVED } }),
      prisma.activity.count({ where: { status: ActivityStatus.REJECTED } }),
      prisma.activity.count(),
      prisma.activity.count({ where: { blockchainStatus: BlockchainStatus.CONFIRMED } }),
      prisma.activity.count({ where: { blockchainStatus: BlockchainStatus.FAILED } }),
      prisma.appeal.count({ where: { status: AppealStatus.PENDING } }),
    ]);

    res.json({
      success: true,
      data: {
        pendingCount,
        approvedCount,
        rejectedCount,
        totalCount,
        blockchainConfirmedCount,
        blockchainFailedCount,
        appealsCount,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/verification/pending
 * Retrieves all activities currently pending auditor verification
 */
export async function getPendingActivities(req: Request, res: Response, next: NextFunction) {
  try {
    const activities = await prisma.activity.findMany({
      where: {
        status: ActivityStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        verifications: {
          include: {
            verifier: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: { verifiedAt: 'desc' },
        },
        appeals: {
          where: { status: { in: [AppealStatus.PENDING, AppealStatus.UNDER_REVIEW] } },
        },
      },
      orderBy: {
        createdAt: 'asc', // FIFO review queue
      },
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
 * GET /api/verification/activities/:id
 * Retrieves a single activity with submitter details, verification history, and blockchain status
 */
export async function getActivityForReview(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const activity = await prisma.activity.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            walletAddress: true,
          },
        },
        verifications: {
          include: {
            verifier: {
              select: {
                id: true,
                name: true,
                email: true,
                walletAddress: true,
              },
            },
          },
          orderBy: {
            verifiedAt: 'desc',
          },
        },
        appeals: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            reviewedByUser: { select: { id: true, name: true, email: true } },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        assignments: {
          include: {
            verifier: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!activity) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'ACTIVITY_NOT_FOUND',
          message: `No activity found with ID: ${id}`,
        },
      });
    }

    const tally = await calculateVotingTally(id);

    res.json({
      success: true,
      data: {
        ...activity,
        tally,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/verification/activities/:id/approve
 * Casts an independent verifier's approval vote.
 * Implements Feature 1 (Multiple Verifiers) & Feature 2 (Majority Voting).
 */
export async function approveActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const verifierId = req.user!.id;
    const validated = ApproveSchema.parse(req.body);

    const result = await castVerifierVote({
      activityId: id,
      verifierId,
      decision: VerificationDecision.APPROVED,
      remarks: validated.remarks || 'Activity inspected and approved by authorized verifier.',
      evidenceCandidate: validated.evidenceBase64 || validated.evidenceImageUrl,
    });

    const isConsensusApproved = result.tally.status === ActivityStatus.APPROVED;

    res.json({
      success: true,
      message: isConsensusApproved
        ? 'Green activity reached majority approval consensus and was anchored to Ethereum Sepolia.'
        : `Approval vote recorded (${result.tally.approvals}/${result.tally.minApprovalsRequired} required approvals). Activity remains PENDING.`,
      data: {
        activity: result.activity,
        verification: result.newVote,
        tally: result.tally,
        blockchain: result.blockchain,
      },
    });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code || 'VERIFICATION_ERROR',
          message: error.message,
        },
      });
    }
    next(error);
  }
}

/**
 * POST /api/verification/activities/:id/reject
 * Casts an independent verifier's rejection vote with mandatory reason.
 * Implements Feature 3 (Mandatory Rejection Reasons) & Feature 2 (Majority Voting).
 */
export async function rejectActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const verifierId = req.user!.id;
    const validated = RejectSchema.parse(req.body);

    const result = await castVerifierVote({
      activityId: id,
      verifierId,
      decision: VerificationDecision.REJECTED,
      remarks: validated.remarks.trim(),
    });

    const isConsensusRejected = result.tally.status === ActivityStatus.REJECTED;

    res.json({
      success: true,
      message: isConsensusRejected
        ? 'Green activity rejected by majority verifier consensus.'
        : `Rejection vote recorded (${result.tally.rejections} rejections recorded). Activity remains PENDING.`,
      data: {
        activity: result.activity,
        verification: result.newVote,
        tally: result.tally,
      },
    });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code || 'VERIFICATION_ERROR',
          message: error.message,
        },
      });
    }
    next(error);
  }
}

/**
 * GET /api/verification/activities/:id/tally
 * Retrieves the current majority voting tally and required threshold.
 */
export async function getActivityVotingTally(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const tally = await calculateVotingTally(id);
    res.json({
      success: true,
      data: tally,
    });
  } catch (error: any) {
    next(error);
  }
}

/**
 * POST /api/activities/:id/appeal
 * Submits an appeal against a rejected or revoked activity.
 * Implements Feature 4 (User Appeal Process) & Feature 6 (Appeal against Revocation).
 */
export async function submitActivityAppeal(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const validated = SubmitAppealSchema.parse(req.body);

    const appeal = await createActivityAppeal({
      activityId: id,
      userId,
      reason: validated.reason,
      additionalEvidenceUrl: validated.additionalEvidenceUrl,
      additionalEvidenceCandidate: validated.additionalEvidenceBase64,
      isRevocationAppeal: validated.isRevocationAppeal,
    });

    res.status(201).json({
      success: true,
      message: 'Appeal successfully submitted and queued for independent verifier review.',
      data: appeal,
    });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code || 'APPEAL_ERROR',
          message: error.message,
        },
      });
    }
    next(error);
  }
}

/**
 * GET /api/activities/:id/appeals
 * Returns the permanent, append-only appeal history for an activity.
 * Implements Feature 5 (Permanent Verification History).
 */
export async function getActivityAppeals(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const appeals = await prisma.appeal.findMany({
      where: { activityId: id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        reviewedByUser: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      count: appeals.length,
      data: appeals,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/verification/appeals
 * Lists pending appeals for review by verifiers/administrators.
 */
export async function getPendingAppeals(req: Request, res: Response, next: NextFunction) {
  try {
    const appeals = await prisma.appeal.findMany({
      where: {
        status: { in: [AppealStatus.PENDING, AppealStatus.UNDER_REVIEW] },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        activity: {
          include: {
            verifications: {
              include: { verifier: { select: { id: true, name: true, email: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({
      success: true,
      count: appeals.length,
      data: appeals,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/verification/appeals/:appealId/review
 * Reviews and resolves a user appeal.
 */
export async function reviewAppeal(req: Request, res: Response, next: NextFunction) {
  try {
    const { appealId } = req.params;
    const reviewerId = req.user!.id;
    const validated = ReviewAppealSchema.parse(req.body);

    const resolved = await resolveAppeal({
      appealId,
      reviewerId,
      decision: validated.decision,
      notes: validated.notes,
    });

    res.json({
      success: true,
      message: `Appeal decision recorded: ${validated.decision}.`,
      data: resolved,
    });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code || 'APPEAL_REVIEW_ERROR',
          message: error.message,
        },
      });
    }
    next(error);
  }
}

/**
 * POST /api/verification/activities/:id/retry-blockchain
 * Safe, idempotent retry for activities that failed blockchain recording or were missing evidence.
 */
export async function retryBlockchainSubmission(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const validated = RetryBlockchainSchema.parse(req.body);

    const activity = await prisma.activity.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!activity) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'ACTIVITY_NOT_FOUND',
          message: `Activity ${id} does not exist`,
        },
      });
    }

    // Must be an approved activity to be anchored on-chain
    if (activity.status !== ActivityStatus.APPROVED) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'ACTIVITY_NOT_APPROVED',
          message: `Cannot anchor activity to blockchain: activity status is ${activity.status}. Only APPROVED activities can be anchored.`,
        },
      });
    }

    // Idempotency: If already confirmed, return current confirmed record
    if (activity.blockchainStatus === BlockchainStatus.CONFIRMED && activity.transactionHash) {
      return res.status(200).json({
        success: true,
        message: 'Activity is already confirmed on Ethereum Sepolia.',
        data: {
          activity,
          alreadyConfirmed: true,
        },
      });
    }

    // Attempt to extract evidence bytes
    const evidenceCandidate =
      validated.evidenceBase64 ||
      validated.evidenceImageUrl ||
      activity.evidenceImageUrl;

    let evidenceBytes: Buffer | null = null;
    let extractionError: string | null = null;

    if (evidenceCandidate) {
      try {
        evidenceBytes = await extractRawEvidenceBytes(evidenceCandidate);
      } catch (err: any) {
        extractionError = err.message;
      }
    } else {
      extractionError =
        'No accessible evidence bytes provided for retry. Please provide evidenceBase64 or an accessible evidenceImageUrl.';
    }

    if (!evidenceBytes) {
      await prisma.activity.update({
        where: { id },
        data: {
          blockchainStatus: BlockchainStatus.FAILED,
          blockchainError: extractionError,
        },
      });

      return res.status(400).json({
        success: false,
        error: {
          code: 'EVIDENCE_NOT_ACCESSIBLE',
          message: extractionError,
        },
      });
    }

    // Update status to PENDING while retrying
    await prisma.activity.update({
      where: { id },
      data: {
        blockchainStatus: BlockchainStatus.PENDING,
        blockchainSubmittedAt: new Date(),
        blockchainError: null,
      },
    });

    // Execute submission
    const blockchainResult = await blockchainService.recordApprovedActivity({
      activityId: activity.id,
      evidenceBytes,
      category: activity.category,
    });

    let updatedActivity;

    if (blockchainResult.success) {
      updatedActivity = await prisma.activity.update({
        where: { id },
        data: {
          blockchainStatus: BlockchainStatus.CONFIRMED,
          onChainActivityId: blockchainResult.onChainActivityId,
          evidenceHash: blockchainResult.evidenceHash,
          categoryHash: blockchainResult.categoryHash,
          transactionHash: blockchainResult.transactionHash || activity.transactionHash,
          contractAddress: blockchainResult.contractAddress,
          chainId: blockchainResult.chainId,
          blockNumber: blockchainResult.blockNumber || activity.blockNumber,
          blockchainConfirmedAt: blockchainResult.confirmedAt || new Date(),
          blockchainError: null,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });
    } else {
      updatedActivity = await prisma.activity.update({
        where: { id },
        data: {
          blockchainStatus: BlockchainStatus.FAILED,
          blockchainError: blockchainResult.error,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });
    }

    res.json({
      success: blockchainResult.success,
      message: blockchainResult.success
        ? 'Activity successfully recorded on Ethereum Sepolia on retry.'
        : `Blockchain retry failed: ${blockchainResult.error}`,
      data: {
        activity: updatedActivity,
        blockchain: blockchainResult,
      },
    });
  } catch (error) {
    next(error);
  }
}
