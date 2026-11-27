/**
 * CarbonQuest Multi-Verifier Majority Voting & Governance Service
 * Milestone 11 - Features 1, 2, 3, 4, 5, 6
 *
 * Implements:
 * 1. Multiple Independent Verifiers: assign at least 3 authorized verifiers;
 *    submitter cannot verify own submission; no double voting.
 * 2. Majority Voting System: configurable threshold (default: 3 assigned, 2 approvals required).
 * 3. Mandatory Rejection Reasons: written reason required (>= 5 chars).
 * 4. User Appeal Process: appeals tracked with statuses PENDING, UNDER_REVIEW, ACCEPTED, REJECTED.
 * 5. Permanent Verification History: append-only audit trail preserving all votes and contract events.
 * 6. Fraud Revocation Workflow: investigation, authorized revocation, on-chain contract call.
 */

import { ActivityStatus, VerificationDecision, BlockchainStatus, Role, AppealStatus } from '@prisma/client';
import prisma from '../db/prisma';
import blockchainService from './blockchain.service';
import { extractRawEvidenceBytes, hashActivityId, hashCategory, hashEvidenceBytes } from './evidenceHasher';

export const DEFAULT_TOTAL_ASSIGNED_VERIFIERS = 3;
export const DEFAULT_MIN_APPROVALS_REQUIRED = 2;

export interface VotingConfig {
  minApprovalsRequired: number;
  totalAssignedVerifiers: number;
}

export interface VotingTally {
  approvals: number;
  rejections: number;
  totalVotes: number;
  minApprovalsRequired: number;
  totalAssignedVerifiers: number;
  status: ActivityStatus;
  eligibleForRegistration: boolean;
  isConsensusReached: boolean;
}

/**
 * Retrieves the current system voting configuration from the database or defaults.
 */
export async function getVotingConfig(): Promise<VotingConfig> {
  try {
    const [minSetting, totalSetting] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: 'min_approvals_required' } }),
      prisma.systemSetting.findUnique({ where: { key: 'total_assigned_verifiers' } }),
    ]);

    const minApprovalsRequired = minSetting
      ? parseInt(minSetting.value, 10)
      : DEFAULT_MIN_APPROVALS_REQUIRED;
    const totalAssignedVerifiers = totalSetting
      ? parseInt(totalSetting.value, 10)
      : DEFAULT_TOTAL_ASSIGNED_VERIFIERS;

    return {
      minApprovalsRequired: isNaN(minApprovalsRequired) ? DEFAULT_MIN_APPROVALS_REQUIRED : minApprovalsRequired,
      totalAssignedVerifiers: isNaN(totalAssignedVerifiers) ? DEFAULT_TOTAL_ASSIGNED_VERIFIERS : totalAssignedVerifiers,
    };
  } catch (err) {
    return {
      minApprovalsRequired: DEFAULT_MIN_APPROVALS_REQUIRED,
      totalAssignedVerifiers: DEFAULT_TOTAL_ASSIGNED_VERIFIERS,
    };
  }
}

/**
 * Updates the voting configuration (Admin only).
 */
export async function updateVotingConfig(minApprovals: number, totalAssigned: number): Promise<VotingConfig> {
  if (minApprovals < 1) {
    throw new Error('Minimum approvals required must be at least 1.');
  }
  if (totalAssigned < minApprovals) {
    throw new Error('Total assigned verifiers cannot be less than minimum approvals required.');
  }

  await Promise.all([
    prisma.systemSetting.upsert({
      where: { key: 'min_approvals_required' },
      update: { value: minApprovals.toString() },
      create: { key: 'min_approvals_required', value: minApprovals.toString() },
    }),
    prisma.systemSetting.upsert({
      where: { key: 'total_assigned_verifiers' },
      update: { value: totalAssigned.toString() },
      create: { key: 'total_assigned_verifiers', value: totalAssigned.toString() },
    }),
  ]);

  return {
    minApprovalsRequired: minApprovals,
    totalAssignedVerifiers: totalAssigned,
  };
}

/**
 * Automatically assigns at least 3 independent verifiers to an activity.
 * Excludes the submitter to prevent conflict of interest.
 */
export async function assignIndependentVerifiers(activityId: string, submitterId: string): Promise<string[]> {
  const config = await getVotingConfig();

  // Find all available verifiers in the system, excluding the submitter
  const eligibleVerifiers = await prisma.user.findMany({
    where: {
      role: { in: [Role.VERIFIER, Role.ADMIN] },
      id: { not: submitterId },
    },
    select: { id: true },
  });

  const existingAssignments = await prisma.activityAssignment.findMany({
    where: { activityId },
    select: { verifierId: true },
  });

  const assignedVerifierIds = new Set(existingAssignments.map((a) => a.verifierId));

  // Determine how many verifiers need to be assigned
  const needed = Math.max(0, config.totalAssignedVerifiers - assignedVerifierIds.size);
  if (needed > 0) {
    const unassigned = eligibleVerifiers.filter((v) => !assignedVerifierIds.has(v.id));
    const toAssign = unassigned.slice(0, needed);

    for (const v of toAssign) {
      try {
        await prisma.activityAssignment.create({
          data: {
            activityId,
            verifierId: v.id,
          },
        });
        assignedVerifierIds.add(v.id);
      } catch (e) {
        // Unique constraint ignore
      }
    }
  }

  return Array.from(assignedVerifierIds);
}

/**
 * Calculates current voting tally and determines consensus status.
 */
export async function calculateVotingTally(activityId: string): Promise<VotingTally> {
  const [config, activity, verifications] = await Promise.all([
    getVotingConfig(),
    prisma.activity.findUnique({ where: { id: activityId } }),
    prisma.verification.findMany({ where: { activityId } }),
  ]);

  if (!activity) {
    throw new Error(`Activity ${activityId} not found.`);
  }

  const approvals = verifications.filter((v) => v.decision === VerificationDecision.APPROVED).length;
  const rejections = verifications.filter((v) => v.decision === VerificationDecision.REJECTED).length;
  const totalVotes = verifications.length;

  const minApprovals = config.minApprovalsRequired;
  const totalAssigned = config.totalAssignedVerifiers;
  // Rejection threshold: when remaining uncast votes cannot achieve minApprovals
  const maxPossibleApprovals = totalAssigned - rejections;
  const isRejectedByMajority = rejections >= Math.ceil(totalAssigned / 2) || maxPossibleApprovals < minApprovals;

  const eligibleForRegistration = approvals >= minApprovals;
  const isConsensusReached = eligibleForRegistration || isRejectedByMajority;

  return {
    approvals,
    rejections,
    totalVotes,
    minApprovalsRequired: minApprovals,
    totalAssignedVerifiers: totalAssigned,
    status: activity.status,
    eligibleForRegistration,
    isConsensusReached,
  };
}

/**
 * Casts an independent verifier's vote (Approval or Rejection) with majority evaluation.
 */
export async function castVerifierVote(params: {
  activityId: string;
  verifierId: string;
  decision: VerificationDecision;
  remarks: string;
  evidenceCandidate?: string | null;
}) {
  const { activityId, verifierId, decision, remarks, evidenceCandidate } = params;

  // 1. Fetch activity
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: {
      verifications: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (!activity) {
    const error: any = new Error(`Activity ${activityId} does not exist`);
    error.statusCode = 404;
    error.code = 'ACTIVITY_NOT_FOUND';
    throw error;
  }

  // 2. Rule: Activity submitter cannot verify their own submission
  if (activity.userId === verifierId) {
    const error: any = new Error('Conflict of interest: Verifiers cannot audit or verify their own submitted activities.');
    error.statusCode = 403;
    error.code = 'CANNOT_VERIFY_OWN_ACTIVITY';
    throw error;
  }

  // 3. Rule: Activity must be PENDING to receive votes
  if (activity.status !== ActivityStatus.PENDING) {
    const error: any = new Error(`Activity is not pending verification. Current status is ${activity.status}.`);
    error.statusCode = 400;
    error.code = 'ACTIVITY_NOT_PENDING';
    throw error;
  }

  // 4. Rule: Prevent the same verifier from voting multiple times
  const alreadyVoted = activity.verifications.some((v) => v.verifierId === verifierId);
  if (alreadyVoted) {
    const error: any = new Error('Duplicate vote rejected: You have already cast a verification decision for this activity.');
    error.statusCode = 409;
    error.code = 'VERIFIER_ALREADY_VOTED';
    throw error;
  }

  // 5. Rule: Mandatory rejection reason (>= 5 characters)
  if (decision === VerificationDecision.REJECTED) {
    if (!remarks || remarks.trim().length < 5) {
      const error: any = new Error('A meaningful rejection reason of at least 5 characters is mandatory.');
      error.statusCode = 400;
      error.code = 'REJECTION_REASON_REQUIRED';
      throw error;
    }
  }

  const effectiveRemarks = remarks.trim() || 'Activity inspected and approved by authorized verifier.';

  // 6. Record vote in atomic append-only database transaction
  const newVerification = await prisma.verification.create({
    data: {
      activityId,
      verifierId,
      decision,
      remarks: effectiveRemarks,
    },
    include: {
      verifier: { select: { id: true, name: true, email: true, walletAddress: true } },
    },
  });

  // 7. Calculate new voting tallies
  const allVerifications = [...activity.verifications, newVerification];
  const approvals = allVerifications.filter((v) => v.decision === VerificationDecision.APPROVED).length;
  const rejections = allVerifications.filter((v) => v.decision === VerificationDecision.REJECTED).length;

  const config = await getVotingConfig();
  const minApprovals = config.minApprovalsRequired;
  const totalAssigned = config.totalAssignedVerifiers;
  const maxPossibleApprovals = totalAssigned - rejections;
  const isRejectedByMajority = rejections >= Math.ceil(totalAssigned / 2) || maxPossibleApprovals < minApprovals;

  let newStatus: ActivityStatus = ActivityStatus.PENDING;
  let blockchainResult: any = null;

  if (approvals >= minApprovals) {
    // Majority Approval Threshold Reached!
    newStatus = ActivityStatus.APPROVED;

    // Trigger blockchain anchoring
    const candidate = evidenceCandidate || activity.evidenceImageUrl;
    let evidenceBytes: Buffer | null = null;
    let evidenceError: string | null = null;

    if (candidate) {
      try {
        evidenceBytes = await extractRawEvidenceBytes(candidate);
      } catch (err: any) {
        evidenceError = err.message;
      }
    } else {
      evidenceError = 'No accessible raw evidence bytes provided for Sepolia anchoring.';
    }

    if (evidenceBytes) {
      const onChainActivityId = hashActivityId(activity.id);
      const evidenceHash = hashEvidenceBytes(evidenceBytes);
      const categoryHash = hashCategory(activity.category);

      await prisma.activity.update({
        where: { id: activityId },
        data: {
          status: ActivityStatus.APPROVED,
          onChainActivityId,
          evidenceHash,
          categoryHash,
          blockchainStatus: BlockchainStatus.PENDING,
          blockchainSubmittedAt: new Date(),
        },
      });

      // Submit to Sepolia smart contract
      blockchainResult = await blockchainService.recordApprovedActivity({
        activityId: activity.id,
        evidenceBytes,
        category: activity.category,
      });

      if (blockchainResult.success) {
        await prisma.activity.update({
          where: { id: activityId },
          data: {
            blockchainStatus: BlockchainStatus.CONFIRMED,
            transactionHash: blockchainResult.transactionHash || undefined,
            contractAddress: blockchainResult.contractAddress,
            chainId: blockchainResult.chainId,
            blockNumber: blockchainResult.blockNumber || undefined,
            blockchainConfirmedAt: blockchainResult.confirmedAt || new Date(),
            blockchainError: null,
          },
        });
      } else {
        await prisma.activity.update({
          where: { id: activityId },
          data: {
            blockchainStatus: BlockchainStatus.FAILED,
            blockchainError: blockchainResult.error,
          },
        });
      }
    } else {
      // Evidence unavailable: preserve DB approval, mark blockchainStatus = FAILED
      await prisma.activity.update({
        where: { id: activityId },
        data: {
          status: ActivityStatus.APPROVED,
          blockchainStatus: BlockchainStatus.FAILED,
          blockchainError: evidenceError,
        },
      });
    }
  } else if (isRejectedByMajority) {
    // Majority Rejection Reached!
    newStatus = ActivityStatus.REJECTED;
    await prisma.activity.update({
      where: { id: activityId },
      data: {
        status: ActivityStatus.REJECTED,
        blockchainStatus: BlockchainStatus.NOT_SUBMITTED,
      },
    });
  } else {
    // Threshold not yet reached: remains PENDING
    newStatus = ActivityStatus.PENDING;
  }

  const updatedActivity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: {
      user: { select: { id: true, name: true, email: true, walletAddress: true } },
      verifications: {
        include: {
          verifier: { select: { id: true, name: true, email: true, walletAddress: true } },
        },
        orderBy: { verifiedAt: 'asc' },
      },
      appeals: {
        orderBy: { createdAt: 'desc' },
      },
      assignments: {
        include: {
          verifier: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  return {
    activity: updatedActivity,
    newVote: newVerification,
    tally: {
      approvals,
      rejections,
      totalVotes: allVerifications.length,
      minApprovalsRequired: minApprovals,
      totalAssignedVerifiers: totalAssigned,
      status: newStatus,
      eligibleForRegistration: approvals >= minApprovals,
      isConsensusReached: approvals >= minApprovals || isRejectedByMajority,
    },
    blockchain: blockchainResult,
  };
}

/**
 * Creates a user appeal against a rejection or revocation.
 * Milestone 11 - Feature 4 & 6.
 */
export async function createActivityAppeal(params: {
  activityId: string;
  userId: string;
  reason: string;
  additionalEvidenceUrl?: string | null;
  additionalEvidenceCandidate?: string | null;
  isRevocationAppeal?: boolean;
}) {
  const { activityId, userId, reason, additionalEvidenceUrl, additionalEvidenceCandidate, isRevocationAppeal } = params;

  if (!reason || reason.trim().length < 5) {
    const error: any = new Error('Appeal reason must be at least 5 characters explaining why the decision is disputed.');
    error.statusCode = 400;
    error.code = 'APPEAL_REASON_REQUIRED';
    throw error;
  }

  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: {
      verifications: true,
      appeals: true,
    },
  });

  if (!activity) {
    const error: any = new Error(`Activity ${activityId} does not exist`);
    error.statusCode = 404;
    error.code = 'ACTIVITY_NOT_FOUND';
    throw error;
  }

  // Submitter check (or admin)
  if (activity.userId !== userId) {
    const error: any = new Error('Only the activity submitter can appeal this decision.');
    error.statusCode = 403;
    error.code = 'NOT_ACTIVITY_OWNER';
    throw error;
  }

  // Must be REJECTED or revoked to be appealable
  if (activity.status !== ActivityStatus.REJECTED && !activity.isRevoked) {
    const error: any = new Error('Only rejected or revoked activities can be appealed.');
    error.statusCode = 400;
    error.code = 'ACTIVITY_NOT_APPEALABLE';
    throw error;
  }

  // Check if an open appeal already exists
  const hasOpenAppeal = activity.appeals.some(
    (a) => a.status === AppealStatus.PENDING || a.status === AppealStatus.UNDER_REVIEW
  );
  if (hasOpenAppeal) {
    const error: any = new Error('An active appeal is already pending review for this activity.');
    error.statusCode = 409;
    error.code = 'ACTIVE_APPEAL_EXISTS';
    throw error;
  }

  // Compute hash of additional evidence if available
  let evidenceHash: string | null = null;
  const candidate = additionalEvidenceCandidate || additionalEvidenceUrl;
  if (candidate) {
    try {
      const rawBytes = await extractRawEvidenceBytes(candidate);
      evidenceHash = hashEvidenceBytes(rawBytes);
    } catch (e) {
      // safe fallback
    }
  }

  // Create Appeal record (immutable, append-only)
  const appeal = await prisma.appeal.create({
    data: {
      activityId,
      userId,
      reason: reason.trim(),
      additionalEvidenceUrl: additionalEvidenceUrl || null,
      evidenceHash,
      status: AppealStatus.PENDING,
      isRevocationAppeal: Boolean(isRevocationAppeal || activity.isRevoked),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  return appeal;
}

/**
 * Reviews and resolves a user appeal (Admin or authorized verifier).
 * When ACCEPTED:
 * - Activity is moved back to PENDING.
 * - Prior rejection records remain permanently in the audit history!
 * - Reassigns to different independent verifiers where possible.
 */
export async function resolveAppeal(params: {
  appealId: string;
  reviewerId: string;
  decision: 'ACCEPTED' | 'REJECTED';
  notes: string;
}) {
  const { appealId, reviewerId, decision, notes } = params;

  const appeal = await prisma.appeal.findUnique({
    where: { id: appealId },
    include: {
      activity: {
        include: { verifications: true },
      },
    },
  });

  if (!appeal) {
    const error: any = new Error(`Appeal ${appealId} not found.`);
    error.statusCode = 404;
    error.code = 'APPEAL_NOT_FOUND';
    throw error;
  }

  if (appeal.status === AppealStatus.ACCEPTED || appeal.status === AppealStatus.REJECTED) {
    const error: any = new Error(`This appeal has already been resolved with status: ${appeal.status}.`);
    error.statusCode = 409;
    error.code = 'APPEAL_ALREADY_RESOLVED';
    throw error;
  }

  const updatedAppeal = await prisma.appeal.update({
    where: { id: appealId },
    data: {
      status: decision === 'ACCEPTED' ? AppealStatus.ACCEPTED : AppealStatus.REJECTED,
      decisionNotes: notes.trim(),
      reviewedByUserId: reviewerId,
      resolvedAt: new Date(),
    },
  });

  if (decision === 'ACCEPTED') {
    // When appeal is accepted, move activity back to PENDING for independent re-audit.
    // The previous verifications and appeal are permanently preserved in audit history!
    await prisma.activity.update({
      where: { id: appeal.activityId },
      data: {
        status: ActivityStatus.PENDING,
        isRevoked: false,
        blockchainStatus: BlockchainStatus.NOT_SUBMITTED,
      },
    });

    // Assign different independent verifiers if possible
    await assignIndependentVerifiers(appeal.activityId, appeal.activity.userId);
  }

  return updatedAppeal;
}

/**
 * Initiates a fraud investigation on an approved activity (Admin only).
 * Milestone 11 - Feature 6.
 */
export async function initiateFraudInvestigation(params: {
  activityId: string;
  adminId: string;
  reason: string;
  evidenceUrl?: string | null;
}) {
  const { activityId, adminId, reason, evidenceUrl } = params;

  if (!reason || reason.trim().length < 5) {
    const error: any = new Error('A detailed reason (minimum 5 characters) is required to initiate a fraud investigation.');
    error.statusCode = 400;
    error.code = 'INVESTIGATION_REASON_REQUIRED';
    throw error;
  }

  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
  });

  if (!activity) {
    const error: any = new Error(`Activity ${activityId} does not exist`);
    error.statusCode = 404;
    error.code = 'ACTIVITY_NOT_FOUND';
    throw error;
  }

  const updated = await prisma.activity.update({
    where: { id: activityId },
    data: {
      underInvestigation: true,
      investigationReason: reason.trim(),
      investigationEvidenceUrl: evidenceUrl || null,
      investigationStartedAt: new Date(),
    },
  });

  return updated;
}

/**
 * Revokes approval when fraud is confirmed (Admin only).
 * Calls on-chain contract revokeActivityApproval and logs append-only audit trail.
 * Milestone 11 - Feature 6.
 */
export async function revokeActivityForFraud(params: {
  activityId: string;
  adminId: string;
  reason: string;
}) {
  const { activityId, adminId, reason } = params;

  if (!reason || reason.trim().length < 5) {
    const error: any = new Error('A valid revocation reason (minimum 5 characters) is required.');
    error.statusCode = 400;
    error.code = 'REVOCATION_REASON_REQUIRED';
    throw error;
  }

  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: { verifications: true },
  });

  if (!activity) {
    const error: any = new Error(`Activity ${activityId} does not exist`);
    error.statusCode = 404;
    error.code = 'ACTIVITY_NOT_FOUND';
    throw error;
  }

  if (activity.status !== ActivityStatus.APPROVED && !activity.underInvestigation) {
    const error: any = new Error(`Cannot revoke: Activity status is ${activity.status}. Only APPROVED activities can be revoked.`);
    error.statusCode = 400;
    error.code = 'ACTIVITY_NOT_APPROVED';
    throw error;
  }

  // Attempt smart contract revocation if activity was registered on-chain
  let onChainRevocationResult: any = null;
  if (activity.onChainActivityId || activity.blockchainStatus === BlockchainStatus.CONFIRMED) {
    try {
      onChainRevocationResult = await blockchainService.revokeActivityApproval(
        activity.id,
        reason.trim()
      );
    } catch (e: any) {
      onChainRevocationResult = { success: false, error: e.message };
    }
  }

  // Atomic database update: Set status to REJECTED, record revocation metadata,
  // and append a new verification audit record preserving the entire history.
  const [updatedActivity, auditRecord] = await prisma.$transaction([
    prisma.activity.update({
      where: { id: activityId },
      data: {
        status: ActivityStatus.REJECTED,
        underInvestigation: false,
        isRevoked: true,
        revocationReason: reason.trim(),
        revokedAt: new Date(),
        revokedByUserId: adminId,
        revocationTxHash: onChainRevocationResult?.transactionHash || null,
        blockchainStatus: BlockchainStatus.FAILED,
        blockchainError: `Fraud Revoked: ${reason.trim()}`,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        verifications: {
          include: {
            verifier: { select: { id: true, name: true, email: true } },
          },
        },
        appeals: true,
      },
    }),
    prisma.verification.create({
      data: {
        activityId,
        verifierId: adminId,
        decision: VerificationDecision.REJECTED,
        remarks: `[FRAUD REVOCATION CONFIRMED] ${reason.trim()}`,
      },
    }),
  ]);

  return {
    activity: updatedActivity,
    auditRecord,
    onChainRevocation: onChainRevocationResult,
  };
}
