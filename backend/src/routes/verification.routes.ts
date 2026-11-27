/**
 * CarbonQuest Verification Routes
 * Milestone 6 - Secure Verifier Access (RBAC)
 * Milestone 9 - Backend and Blockchain Integration (Ethereum Sepolia)
 * Milestone 11 - Features 1-6: Multi-Verifier Majority Voting & Appeals Review
 */

import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getVerificationStats,
  getPendingActivities,
  getActivityForReview,
  approveActivity,
  rejectActivity,
  retryBlockchainSubmission,
  getBlockchainStatus,
  getActivityVotingTally,
  getPendingAppeals,
  reviewAppeal,
} from '../controllers/verification.controller';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

// Protect ALL routes in this router: requires valid token AND Role.VERIFIER (or ADMIN)
router.use(authenticateToken);
router.use(requireRole([Role.VERIFIER, Role.ADMIN]));

router.get('/status', getBlockchainStatus);
router.get('/blockchain/status', getBlockchainStatus);
router.get('/stats', getVerificationStats);
router.get('/pending', getPendingActivities);
router.get('/activities/:id', getActivityForReview);
router.get('/activities/:id/tally', getActivityVotingTally);
router.post('/activities/:id/approve', approveActivity);
router.post('/activities/:id/reject', rejectActivity);
router.post('/activities/:id/retry-blockchain', retryBlockchainSubmission);

// Feature 4: Appeals Review
router.get('/appeals', getPendingAppeals);
router.post('/appeals/:appealId/review', reviewAppeal);

export default router;
