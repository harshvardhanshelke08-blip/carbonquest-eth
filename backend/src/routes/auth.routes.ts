/**
 * CarbonQuest Authentication Routes
 * Milestone 6
 */

import { Router } from 'express';
import {
  register,
  login,
  getMe,
  getWalletChallenge,
  verifyWalletSignature,
  disconnectWallet,
} from '../controllers/auth.controller';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, getMe);
router.post('/wallet/challenge', authenticateToken, getWalletChallenge);
router.post('/wallet/verify', authenticateToken, verifyWalletSignature);
router.post('/wallet/disconnect', authenticateToken, disconnectWallet);

export default router;
