/**
 * Activity Routes
 * Endpoints for /api/activities
 * Milestone 11 - Features 4 & 5: Appeals and Verification Audit Trail
 */

import { Router } from 'express';
import {
  createActivity,
  getActivities,
  getActivityById,
  getActivitiesByUser,
  updateActivity,
} from '../controllers/activity.controller';
import {
  submitActivityAppeal,
  getActivityAppeals,
} from '../controllers/verification.controller';
import { authenticateToken, optionalAuthenticateToken } from '../middleware/auth';

const router = Router();

// Activity CRUD Endpoints
router.post('/', optionalAuthenticateToken, createActivity);
router.get('/', getActivities);
router.get('/:id', getActivityById);
router.get('/user/:userId', getActivitiesByUser);
router.put('/:id', updateActivity);

// User Appeal & Audit Endpoints (Features 4 & 5)
router.post('/:id/appeal', authenticateToken, submitActivityAppeal);
router.get('/:id/appeals', getActivityAppeals);

export default router;
