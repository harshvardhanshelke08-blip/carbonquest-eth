/**
 * CarbonQuest Administrator Routes
 * Milestone 10 - Administrative Monitoring & Role-Based Control
 * Milestone 11 - Majority Voting Configuration, Fraud Investigation & Revocation
 */

import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getAdminUsers,
  updateUserRole,
  getAdminVerifiers,
  getAdminActivities,
  getAdminVerifications,
  getAdminBlockchainAudit,
  adminRevokeActivity,
  adminRevokeFraud,
  adminInitiateInvestigation,
  getAdminVotingConfig,
  updateAdminVotingConfig,
  getAdminVerifierRequests,
  approveVerifierRequest,
  rejectVerifierRequest,
  removeVerifier,
  sendVerifierInvitation,
  getAdminVerifierInvitations,
  revokeVerifierInvitation,
  getAdminAuditLogs,
} from '../controllers/admin.controller';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

// Strict RBAC: All endpoints require authenticated user with Role.ADMIN
router.use(authenticateToken);
router.use(requireRole(Role.ADMIN));

router.get('/users', getAdminUsers);
router.patch('/users/:id/role', updateUserRole);
router.get('/verifiers', getAdminVerifiers);
router.post('/verifiers/:id/remove', removeVerifier);
router.get('/activities', getAdminActivities);
router.get('/verifications', getAdminVerifications);
router.get('/blockchain/audit', getAdminBlockchainAudit);

// Verifier Requests Management (Admin Only)
router.get('/verifier-requests', getAdminVerifierRequests);
router.post('/verifier-requests/:id/approve', approveVerifierRequest);
router.post('/verifier-requests/:id/reject', rejectVerifierRequest);

// Verifier Invitations Management (Admin Only)
router.post('/verifier-invitations', sendVerifierInvitation);
router.get('/verifier-invitations', getAdminVerifierInvitations);
router.delete('/verifier-invitations/:id', revokeVerifierInvitation);

// Audit History Logs (Admin Only)
router.get('/audit-logs', getAdminAuditLogs);

// Feature 2: Voting Configuration
router.get('/config/voting', getAdminVotingConfig);
router.post('/config/voting', updateAdminVotingConfig);

// Feature 6: Fraud Investigation & Revocation
router.post('/activities/:id/investigate', adminInitiateInvestigation);
router.post('/activities/:id/revoke', adminRevokeFraud);
router.post('/activities/:id/revoke-approval', adminRevokeActivity);

export default router;
