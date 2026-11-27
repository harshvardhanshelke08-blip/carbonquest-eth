/**
 * CarbonQuest Verifier Request & Invitation User Routes
 */

import { Router } from 'express';
import {
  createVerifierRequest,
  getMyVerifierRequests,
  cancelVerifierRequest,
  acceptVerifierInvitation,
} from '../controllers/verifier-request.controller';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

router.post('/verifier-requests', createVerifierRequest);
router.get('/verifier-requests/my', getMyVerifierRequests);
router.post('/verifier-requests/:id/cancel', cancelVerifierRequest);
router.post('/verifier-invitations/accept', acceptVerifierInvitation);

export default router;
