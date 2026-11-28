/**
 * CarbonQuest Activity Controller
 * Implements REST API endpoints for environmental activity submission and retrieval.
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ActivityStatus, BlockchainStatus } from '@prisma/client';
import prisma from '../db/prisma';
import { extractRawEvidenceBytes, hashEvidenceBytes, hashCategory } from '../services/evidenceHasher';

// Validation Schemas
const CreateActivitySchema = z.object({
  userId: z.string().min(1, 'User ID is required').optional().default('user-demo-1'),
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.string().min(1, 'Category is required'),
  location: z.string().min(1, 'Location is required'),
  activityDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid activityDate format. Must be a valid date string.',
  }),
  evidenceImageUrl: z.string().optional().nullable(),
  evidenceBase64: z.string().optional().nullable(),
});

const UpdateActivitySchema = z.object({
  title: z.string().min(3).max(100).optional(),
  description: z.string().min(10).optional(),
  location: z.string().min(1).optional(),
  activityDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: 'Invalid activityDate format',
    })
    .optional(),
  evidenceImageUrl: z.string().optional().nullable(),
  status: z.any().optional(), // Used to intercept direct approval attempts
});

/**
 * POST /api/activities
 * Create a new green activity. Status is strictly forced to PENDING.
 */
export async function createActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const validatedData = CreateActivitySchema.parse(req.body);
    const targetUserId = req.user!.id;

    // Ensure the user exists (or create default demo user if needed)
    let user = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User account not found.',
        },
      });
    }

    // Attempt to compute Keccak-256 evidence hash from raw binary bytes if available
    let evidenceHash: string | null = null;
    const candidateEvidence = validatedData.evidenceBase64 || validatedData.evidenceImageUrl;
    if (candidateEvidence && !candidateEvidence.startsWith('file:') && !candidateEvidence.startsWith('content:')) {
      try {
        const rawBytes = await extractRawEvidenceBytes(candidateEvidence);
        evidenceHash = hashEvidenceBytes(rawBytes);
      } catch (hashErr) {
        // Safe fallback: local mobile paths will be hashed upon verification if uploaded
      }
    }

    const categoryHash = hashCategory(validatedData.category);

    // Force status to PENDING regardless of any client input
    const newActivity = await prisma.activity.create({
      data: {
        userId: user.id,
        title: validatedData.title,
        description: validatedData.description,
        category: validatedData.category,
        location: validatedData.location,
        activityDate: new Date(validatedData.activityDate),
        evidenceImageUrl: validatedData.evidenceImageUrl || null,
        evidenceHash,
        categoryHash,
        blockchainStatus: BlockchainStatus.NOT_SUBMITTED,
        status: ActivityStatus.PENDING, // Strictly compulsory initial status
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Activity submitted successfully and is pending verification',
      data: newActivity,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/activities
 * Retrieve all activities (optionally filtered by category or status)
 */
export async function getActivities(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, category, limit } = req.query;

    const where: { [key: string]: any } = {};

    if (status && typeof status === 'string') {
      const upper = status.toUpperCase();
      if (upper === 'PENDING' || upper === 'APPROVED' || upper === 'REJECTED') {
        where.status = upper as ActivityStatus;
      }
    }

    if (category && typeof category === 'string') {
      where.category = category;
    }

    const take = limit ? parseInt(limit as string, 10) : undefined;

    const activities = await prisma.activity.findMany({
      where,
      orderBy: { activityDate: 'desc' },
      take,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        verifications: {
          orderBy: { verifiedAt: 'desc' },
          take: 1,
        },
      },
    });

    res.status(200).json({
      success: true,
      count: activities.length,
      data: activities,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/activities/:id
 * Retrieve a single activity by ID
 */
export async function getActivityById(req: Request, res: Response, next: NextFunction) {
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
          },
        },
        verifications: {
          include: {
            verifier: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!activity) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'ACTIVITY_NOT_FOUND',
          message: `Activity with ID '${id}' was not found`,
        },
      });
    }

    res.status(200).json({
      success: true,
      data: activity,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/activities/user/:userId
 * Retrieve all activities created by a specific user
 */
export async function getActivitiesByUser(req: Request, res: Response, next: NextFunction) {
  try {
    const { userId } = req.params;

    // Authorization: users may only view their own activity history
    if (req.user && req.user.id !== userId && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You are not authorized to view this user\'s activities.',
        },
      });
    }

    const activities = await prisma.activity.findMany({
      where: { userId },
      orderBy: { activityDate: 'desc' },
      include: {
        verifications: {
          orderBy: { verifiedAt: 'desc' },
          take: 1,
        },
      },
    });

    res.status(200).json({
      success: true,
      count: activities.length,
      data: activities,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/activities/:id
 * Update permitted activity fields. Direct self-approval is strictly forbidden.
 */
export async function updateActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const validatedData = UpdateActivitySchema.parse(req.body);

    // Explicit security rule: Do not allow users to directly approve their own activities
    if (validatedData.status !== undefined) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED_STATUS_CHANGE',
          message:
            'Direct status modification is forbidden. Activities must be audited and verified through official verification workflows.',
        },
      });
    }

    // Verify activity exists
    const existing = await prisma.activity.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'ACTIVITY_NOT_FOUND',
          message: `Activity with ID '${id}' was not found`,
        },
      });
    }

    // Prepare update data with only permitted fields
    const updateData: { [key: string]: any } = {};
    if (validatedData.title !== undefined) updateData.title = validatedData.title;
    if (validatedData.description !== undefined) updateData.description = validatedData.description;
    if (validatedData.location !== undefined) updateData.location = validatedData.location;
    if (validatedData.activityDate !== undefined)
      updateData.activityDate = new Date(validatedData.activityDate);
    if (validatedData.evidenceImageUrl !== undefined)
      updateData.evidenceImageUrl = validatedData.evidenceImageUrl;

    const updated = await prisma.activity.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(200).json({
      success: true,
      message: 'Activity updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}
