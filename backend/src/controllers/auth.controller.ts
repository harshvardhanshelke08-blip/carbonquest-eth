/**
 * CarbonQuest Authentication Controller
 * Milestone 6 - Secure Registration, Login, and Identity Resolution
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { ethers } from 'ethers';
import { Role } from '@prisma/client';
import prisma from '../db/prisma';
import config from '../config/env';

// Validation Schemas
const RegisterSchema = z.object({
  email: z.string().email('Invalid email address format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  walletAddress: z.string().optional().nullable(),
});

const LoginSchema = z.object({
  email: z.string().email('Invalid email address format'),
  password: z.string().min(1, 'Password is required'),
});

const WalletChallengeRequestSchema = z.object({
  walletAddress: z.string().min(1, 'Wallet address is required'),
});

const VerifyWalletSchema = z.object({
  walletAddress: z.string().min(1, 'Wallet address is required'),
  signature: z.string().min(1, 'Signature is required'),
  nonce: z.string().min(1, 'Nonce is required'),
});

// Single-use challenge store for cryptographic wallet authentication (replay protected)
interface WalletChallengeRecord {
  userId: string;
  walletAddress: string;
  nonce: string;
  message: string;
  issuedAt: number;
  expiresAt: number;
  used: boolean;
}

const activeWalletChallenges = new Map<string, WalletChallengeRecord>();

// Automatically clean up expired challenges periodically
setInterval(() => {
  const now = Date.now();
  for (const [nonce, challenge] of activeWalletChallenges.entries()) {
    if (challenge.expiresAt < now || challenge.used) {
      activeWalletChallenges.delete(nonce);
    }
  }
}, 3 * 60 * 1000);

function signToken(user: { id: string; email: string; name: string; role: Role }): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn as any }
  );
}

/**
 * POST /api/auth/register
 * Normal registration: strictly assigns Role.USER.
 */
export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = RegisterSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { email: validated.email.toLowerCase() },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'An account with this email address already exists.',
        },
      });
    }

    const passwordHash = await bcrypt.hash(validated.password, 10);

    const newUser = await prisma.user.create({
      data: {
        email: validated.email.toLowerCase(),
        name: validated.name.trim(),
        passwordHash,
        role: Role.USER, // Strictly enforced: public registration always creates normal USER
        walletAddress: validated.walletAddress?.trim() || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        walletAddress: true,
        createdAt: true,
      },
    });

    const token = signToken(newUser);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: newUser,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 * Validates credentials and returns JWT token with user role.
 */
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = LoginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: validated.email.toLowerCase() },
    });

    if (!user || !user.passwordHash) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    const isMatch = await bcrypt.compare(validated.password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        walletAddress: user.walletAddress,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/me
 * Returns authenticated user profile.
 */
export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        walletAddress: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User record not found' },
      });
    }

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/wallet/challenge
 * Generates a single-use cryptographic nonce challenge for the authenticated user.
 */
export async function getWalletChallenge(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required to request a wallet verification challenge.' },
      });
    }

    const { walletAddress } = WalletChallengeRequestSchema.parse(req.body);

    if (!ethers.isAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ADDRESS', message: 'The provided wallet address is not a valid Ethereum address.' },
      });
    }

    const checksummedAddress = ethers.getAddress(walletAddress);

    // Conflict Check: Check if this wallet address is already linked to another user account
    const existingOwner = await prisma.user.findFirst({
      where: {
        walletAddress: {
          equals: checksummedAddress,
          mode: 'insensitive',
        },
        id: { not: req.user.id },
      },
      select: { id: true, email: true },
    });

    if (existingOwner) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'WALLET_ALREADY_LINKED',
          message: 'This wallet address is already associated with another CarbonQuest user account.',
        },
      });
    }

    // Generate 32-byte cryptographically secure random nonce
    const nonce = crypto.randomBytes(32).toString('hex');
    const issuedAt = Date.now();
    const expiresAt = issuedAt + 10 * 60 * 1000; // 10 minutes validity

    const message = [
      'CarbonQuest Environmental Registry',
      'Wallet Ownership Verification',
      '',
      `User ID: ${req.user.id}`,
      `Wallet: ${checksummedAddress}`,
      `Nonce: ${nonce}`,
      `Network: Ethereum Sepolia (Chain ID 11155111)`,
      `Issued At: ${new Date(issuedAt).toISOString()}`,
      `Expires At: ${new Date(expiresAt).toISOString()}`,
      '',
      'Sign this message with your MetaMask wallet to verify ownership for CarbonQuest.',
      'This signature is completely free and requires zero gas.',
    ].join('\n');

    // Store challenge with single-use flag
    activeWalletChallenges.set(nonce, {
      userId: req.user.id,
      walletAddress: checksummedAddress,
      nonce,
      message,
      issuedAt,
      expiresAt,
      used: false,
    });

    res.json({
      success: true,
      data: {
        nonce,
        message,
        walletAddress: checksummedAddress,
        expiresAt,
        chainId: 11155111,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/wallet/verify
 * Cryptographically verifies the personal signature and links the wallet to the user.
 * Implements strict single-use nonce validation to prevent replay attacks.
 */
export async function verifyWalletSignature(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required to verify wallet signature.' },
      });
    }

    const { walletAddress, signature, nonce } = VerifyWalletSchema.parse(req.body);

    if (!ethers.isAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ADDRESS', message: 'Invalid Ethereum wallet address format.' },
      });
    }

    const checksummedAddress = ethers.getAddress(walletAddress);
    const challenge = activeWalletChallenges.get(nonce);

    if (!challenge) {
      return res.status(400).json({
        success: false,
        error: { code: 'CHALLENGE_NOT_FOUND', message: 'Challenge nonce not found. Please request a new challenge.' },
      });
    }

    // Ownership check: Challenge must belong to the calling user
    if (challenge.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'This challenge was issued to a different user.' },
      });
    }

    // Replay attack prevention: single-use enforcement
    if (challenge.used) {
      activeWalletChallenges.delete(nonce);
      return res.status(400).json({
        success: false,
        error: { code: 'REPLAY_DETECTED', message: 'This challenge nonce has already been consumed. Replay attacks are rejected.' },
      });
    }

    // Consume challenge immediately
    challenge.used = true;
    activeWalletChallenges.delete(nonce);

    // Expiration check
    if (Date.now() > challenge.expiresAt) {
      return res.status(400).json({
        success: false,
        error: { code: 'CHALLENGE_EXPIRED', message: 'Verification challenge has expired. Please request a new one.' },
      });
    }

    // Target address check
    if (challenge.walletAddress.toLowerCase() !== checksummedAddress.toLowerCase()) {
      return res.status(400).json({
        success: false,
        error: { code: 'ADDRESS_MISMATCH', message: 'Signing wallet address does not match target challenge address.' },
      });
    }

    // Cryptographic recovery of signer public address from signature
    let recoveredAddress: string;
    try {
      recoveredAddress = ethers.verifyMessage(challenge.message, signature);
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: { code: 'MALFORMED_SIGNATURE', message: `Could not parse cryptographic signature: ${err.message}` },
      });
    }

    if (recoveredAddress.toLowerCase() !== checksummedAddress.toLowerCase()) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_SIGNATURE',
          message: `Signature recovery mismatch: Recovered ${recoveredAddress} does not match claimed ${checksummedAddress}.`,
        },
      });
    }

    // Re-verify no race-condition wallet ownership conflict in PostgreSQL
    const existingOwner = await prisma.user.findFirst({
      where: {
        walletAddress: {
          equals: checksummedAddress,
          mode: 'insensitive',
        },
        id: { not: req.user.id },
      },
      select: { id: true, email: true },
    });

    if (existingOwner) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'WALLET_ALREADY_LINKED',
          message: 'This wallet address is already linked to another user account.',
        },
      });
    }

    // Associate verified wallet with user record
    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: { walletAddress: checksummedAddress },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        walletAddress: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      message: 'Wallet address cryptographically verified and successfully linked to your account.',
      user: updatedUser,
      verifiedAddress: checksummedAddress,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/wallet/disconnect
 * Unlinks the connected wallet from the authenticated user.
 */
export async function disconnectWallet(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: { walletAddress: null },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        walletAddress: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      message: 'Wallet disconnected and unlinked from user account.',
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
}
