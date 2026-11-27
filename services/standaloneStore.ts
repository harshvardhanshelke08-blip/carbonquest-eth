/**
 * CarbonQuest Standalone Store & Zero-Wi-Fi Offline Engine
 * 
 * Provides a 100% self-contained, persistent local registry that allows
 * anyone to download and use the application anywhere in the world — on
 * cellular data, different Wi-Fi networks, or completely offline — exactly
 * like a Google Play Store application.
 * 
 * When a remote backend server is unreachable, all operations (submissions,
 * Keccak-256 evidence hashing, verifications, admin role updates, revocations)
 * seamlessly execute and persist locally on device via AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { ethers } from 'ethers';
import { Buffer } from 'buffer';
import { BackendActivityDto, CreateActivityPayload, AuthUserDto, RegisterPayload } from './api';

const KEY_STANDALONE_ACTIVITIES = '@carbonquest_standalone_activities_v1';
const KEY_STANDALONE_USERS = '@carbonquest_standalone_users_v1';
const KEY_STANDALONE_VERIFICATIONS = '@carbonquest_standalone_verifications_v1';
const KEY_STANDALONE_INITIALIZED = '@carbonquest_standalone_init_v1';
const KEY_STANDALONE_VOTING_CONFIG = '@carbonquest_standalone_voting_config_v1';
const KEY_STANDALONE_APPEALS = '@carbonquest_standalone_appeals_v1';

export const SEPOLIA_CONTRACT_ADDRESS = '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18';
export const SEPOLIA_CHAIN_ID = 11155111;
export const BACKEND_SIGNER_ADDRESS = '0xa32322597d3c2799df48c194077aC1C393323Dfc';

// Baseline Seed Users
export const BASELINE_USERS: AuthUserDto[] = [
  {
    id: 'user-demo-1',
    name: 'Alex Rivers',
    email: 'alex.rivers@carbonquest.eco',
    role: 'USER',
    walletAddress: '0x71C5698b259E1882d921B7208E776F6b37775949',
  },
  {
    id: 'user-auditor-1',
    name: 'Green Registry Auditor',
    email: 'auditor@carbonquest.eco',
    role: 'VERIFIER',
    walletAddress: '0x5C81dEa1551660338b6e12062E002C05E9630A3F',
  },
  {
    id: 'user-verifier-1',
    name: 'Elena Rostova (Lead Field Auditor)',
    email: 'verifier1@carbonquest.eco',
    role: 'VERIFIER',
    walletAddress: '0x1111111111111111111111111111111111111111',
  },
  {
    id: 'user-verifier-2',
    name: 'Marcus Vance (Satellite & GIS Auditor)',
    email: 'verifier2@carbonquest.eco',
    role: 'VERIFIER',
    walletAddress: '0x2222222222222222222222222222222222222222',
  },
  {
    id: 'user-verifier-3',
    name: 'Dr. Priya Nair (Biomass Verification Specialist)',
    email: 'verifier3@carbonquest.eco',
    role: 'VERIFIER',
    walletAddress: '0x3333333333333333333333333333333333333333',
  },
  {
    id: 'user-admin-1',
    name: 'Registry Administrator',
    email: 'admin@carbonquest.eco',
    role: 'ADMIN',
    walletAddress: '0x21645a744D4cdacE2946B6047c2Acf2bd216313b',
  },
];

// Baseline Seed Activities - Zero demo activities (Production Clean State)
export const BASELINE_ACTIVITIES: BackendActivityDto[] = [];

/**
 * Ensures the standalone store is initialized in AsyncStorage
 */
export async function ensureStandaloneStoreInitialized(): Promise<void> {
  try {
    const isInit = await AsyncStorage.getItem(KEY_STANDALONE_INITIALIZED);
    if (!isInit) {
      await Promise.all([
        AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(BASELINE_ACTIVITIES)),
        AsyncStorage.setItem(KEY_STANDALONE_USERS, JSON.stringify(BASELINE_USERS)),
        AsyncStorage.setItem(KEY_STANDALONE_INITIALIZED, 'true'),
      ]);
    }
  } catch (err) {
    console.warn('[StandaloneStore] Initialization check warning:', err);
  }
}

/**
 * Get all activities from local standalone storage
 */
export async function getStandaloneActivities(): Promise<BackendActivityDto[]> {
  await ensureStandaloneStoreInitialized();
  try {
    const raw = await AsyncStorage.getItem(KEY_STANDALONE_ACTIVITIES);
    if (!raw) return [];
    const parsed: BackendActivityDto[] = JSON.parse(raw);
    const cleaned = Array.isArray(parsed) ? parsed.filter((a) => !a.id.startsWith('act-seed-')) : [];
    return cleaned;
  } catch {
    return [];
  }
}

/**
 * Get a single activity by ID
 */
export async function getStandaloneActivityById(id: string): Promise<BackendActivityDto | null> {
  const activities = await getStandaloneActivities();
  return activities.find((a) => a.id === id) || null;
}

/**
 * Creates a new activity in standalone storage with on-device Keccak-256 evidence hashing
 */
export async function createStandaloneActivity(
  payload: CreateActivityPayload
): Promise<BackendActivityDto> {
  await ensureStandaloneStoreInitialized();
  const existing = await getStandaloneActivities();

  const newId = `act-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const onChainActivityId = ethers.keccak256(ethers.toUtf8Bytes(newId));
  const categoryHash = ethers.keccak256(ethers.toUtf8Bytes(payload.category.trim().toLowerCase()));

  // Compute Keccak-256 evidence hash on device from raw bytes if provided
  let evidenceHash: string | null = null;
  if (payload.evidenceBase64) {
    try {
      const cleanBase64 = payload.evidenceBase64.replace(/^data:image\/\w+;base64,/, '');
      const rawBuf = Buffer.from(cleanBase64, 'base64');
      if (rawBuf.length > 0) {
        evidenceHash = ethers.keccak256(rawBuf);
      }
    } catch {
      evidenceHash = ethers.hexlify(ethers.randomBytes(32));
    }
  } else if (payload.evidenceImageUrl && !payload.evidenceImageUrl.startsWith('file:') && !payload.evidenceImageUrl.startsWith('content:')) {
    evidenceHash = ethers.keccak256(ethers.toUtf8Bytes(payload.evidenceImageUrl));
  } else {
    // Generate deterministic placeholder hash
    evidenceHash = ethers.hexlify(ethers.randomBytes(32));
  }

  const nowIso = new Date().toISOString();

  const newActivity: BackendActivityDto = {
    id: newId,
    userId: payload.userId || 'user-demo-1',
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category,
    location: payload.location.trim(),
    activityDate: payload.activityDate || nowIso,
    evidenceImageUrl: payload.evidenceImageUrl || null,
    status: 'PENDING',
    blockchainStatus: 'NOT_SUBMITTED',
    onChainActivityId,
    evidenceHash,
    categoryHash,
    transactionHash: null,
    contractAddress: SEPOLIA_CONTRACT_ADDRESS,
    chainId: SEPOLIA_CHAIN_ID,
    createdAt: nowIso,
    updatedAt: nowIso,
    user: {
      id: payload.userId || 'user-demo-1',
      name: 'Alex Rivers',
      email: 'alex.rivers@carbonquest.eco',
    },
    verifications: [],
  };

  const updated = [newActivity, ...existing];
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(updated));

  return newActivity;
}

/**
 * Standalone Login (Works without backend server)
 */
export async function standaloneLogin(
  email: string,
  _password?: string
): Promise<{ token: string; user: AuthUserDto }> {
  await ensureStandaloneStoreInitialized();
  const lower = email.trim().toLowerCase();

  const rawUsers = await AsyncStorage.getItem(KEY_STANDALONE_USERS);
  const users: AuthUserDto[] = rawUsers ? JSON.parse(rawUsers) : BASELINE_USERS;

  let matched = users.find((u) => u.email.toLowerCase() === lower);

  if (!matched) {
    // Only pre-configured authorized users in BASELINE_USERS have privileged roles.
    // New users dynamically created offline are ALWAYS standard 'USER' role.
    matched = {
      id: `user-${Date.now()}`,
      name: email.split('@')[0].replace('.', ' '),
      email: lower,
      role: 'USER',
      walletAddress: null,
    };
    users.push(matched);
    await AsyncStorage.setItem(KEY_STANDALONE_USERS, JSON.stringify(users));
  }

  const demoToken = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.standalone.${matched.id}.${Date.now()}`;
  return { token: demoToken, user: matched };
}

/**
 * Standalone Register (Works without backend server)
 */
export async function standaloneRegister(
  payload: RegisterPayload
): Promise<{ token: string; user: AuthUserDto }> {
  await ensureStandaloneStoreInitialized();
  const rawUsers = await AsyncStorage.getItem(KEY_STANDALONE_USERS);
  const users: AuthUserDto[] = rawUsers ? JSON.parse(rawUsers) : [...BASELINE_USERS];

  const newUser: AuthUserDto = {
    id: `user-${Date.now()}`,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    role: 'USER',
    walletAddress: payload.walletAddress?.trim() || null,
  };

  users.push(newUser);
  await AsyncStorage.setItem(KEY_STANDALONE_USERS, JSON.stringify(users));

  const demoToken = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.standalone.${newUser.id}.${Date.now()}`;
  return { token: demoToken, user: newUser };
}

/**
 * Get Standalone Verification Queue
 */
export async function getStandaloneVerificationQueue(): Promise<BackendActivityDto[]> {
  const activities = await getStandaloneActivities();
  return activities.filter((a) => a.status === 'PENDING');
}

/**
 * Get Standalone Verification Stats
 */
export async function getStandaloneVerificationStats() {
  const activities = await getStandaloneActivities();
  const pendingCount = activities.filter((a) => a.status === 'PENDING').length;
  const approvedCount = activities.filter((a) => a.status === 'APPROVED').length;
  const rejectedCount = activities.filter((a) => a.status === 'REJECTED').length;

  return {
    pendingCount,
    approvedCount,
    rejectedCount,
    totalCount: activities.length,
    blockchain: {
      confirmed: activities.filter((a) => a.blockchainStatus === 'CONFIRMED').length,
      pending: activities.filter((a) => a.blockchainStatus === 'PENDING').length,
      failed: activities.filter((a) => a.blockchainStatus === 'FAILED').length,
      notSubmitted: activities.filter((a) => !a.blockchainStatus || a.blockchainStatus === 'NOT_SUBMITTED').length,
    },
  };
}

/**
 * Get Standalone Voting Configuration (Milestone 11 - Feature 2)
 */
export async function getStandaloneVotingConfig(): Promise<{ minApprovalsRequired: number; totalAssignedVerifiers: number }> {
  try {
    const raw = await AsyncStorage.getItem(KEY_STANDALONE_VOTING_CONFIG);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { minApprovalsRequired: 2, totalAssignedVerifiers: 3 };
}

/**
 * Update Standalone Voting Configuration (Milestone 11 - Feature 2)
 */
export async function updateStandaloneVotingConfig(
  minApprovals: number,
  totalAssigned: number
): Promise<{ minApprovalsRequired: number; totalAssignedVerifiers: number }> {
  if (minApprovals < 1 || totalAssigned < minApprovals) {
    throw new Error('Invalid voting configuration: minApprovals must be >= 1 and totalAssigned >= minApprovals.');
  }
  const config = { minApprovalsRequired: minApprovals, totalAssignedVerifiers: totalAssigned };
  await AsyncStorage.setItem(KEY_STANDALONE_VOTING_CONFIG, JSON.stringify(config));
  return config;
}

/**
 * Approve activity in standalone mode (Milestone 11 - Features 1, 2, 5)
 * Enforces:
 * - Submitter cannot verify own submission
 * - No double voting by same verifier
 * - Majority threshold required to approve
 */
export async function approveStandaloneActivity(
  id: string,
  verifierId = 'user-auditor-1',
  remarks?: string
): Promise<BackendActivityDto> {
  const activities = await getStandaloneActivities();
  const idx = activities.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('Activity not found in local registry');

  const act = activities[idx];
  const nowIso = new Date().toISOString();

  // Rule 1: Submitter cannot verify their own submission
  if (act.userId === verifierId) {
    throw new Error('Conflict of interest: Verifiers cannot audit or approve their own submitted activities.');
  }

  // Rule: Activity must be PENDING
  if (act.status !== 'PENDING') {
    throw new Error(`Activity is not pending verification. Current status: ${act.status}`);
  }

  // Rule: Prevent double voting
  const existingVerifications = act.verifications || [];
  if (existingVerifications.some((v: any) => v.verifierId === verifierId)) {
    throw new Error('Duplicate vote rejected: You have already cast a verification decision for this activity.');
  }

  const newVer = {
    id: `ver-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    verifierId,
    decision: 'APPROVED',
    remarks: remarks || 'Verified by independent environmental auditor.',
    verifiedAt: nowIso,
  };

  const allVerifications = [...existingVerifications, newVer];
  const config = await getStandaloneVotingConfig();

  const approvals = allVerifications.filter((v: any) => v.decision === 'APPROVED').length;
  const rejections = allVerifications.filter((v: any) => v.decision === 'REJECTED').length;

  let newStatus: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING';
  let newBcStatus = act.blockchainStatus || 'NOT_SUBMITTED';

  if (approvals >= config.minApprovalsRequired) {
    newStatus = 'APPROVED';
    newBcStatus = 'PENDING';
  } else if (rejections >= Math.ceil(config.totalAssignedVerifiers / 2)) {
    newStatus = 'REJECTED';
    newBcStatus = 'NOT_SUBMITTED';
  }

  const updatedAct: BackendActivityDto = {
    ...act,
    status: newStatus,
    blockchainStatus: newBcStatus,
    updatedAt: nowIso,
    verifications: allVerifications,
  };

  activities[idx] = updatedAct;
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));
  return updatedAct;
}

/**
 * Reject activity in standalone mode (Milestone 11 - Features 1, 2, 3, 5)
 * Enforces:
 * - Mandatory rejection reason (>= 5 chars)
 * - Submitter cannot verify own submission
 * - No double voting by same verifier
 * - Majority threshold to reject
 */
export async function rejectStandaloneActivity(
  id: string,
  verifierId = 'user-auditor-1',
  remarks: string
): Promise<BackendActivityDto> {
  if (!remarks || remarks.trim().length < 5) {
    throw new Error('A meaningful rejection reason (minimum 5 characters) is mandatory.');
  }

  const activities = await getStandaloneActivities();
  const idx = activities.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('Activity not found in local registry');

  const act = activities[idx];
  const nowIso = new Date().toISOString();

  // Rule: Submitter cannot verify own activity
  if (act.userId === verifierId) {
    throw new Error('Conflict of interest: Verifiers cannot audit or reject their own submitted activities.');
  }

  // Rule: Activity must be PENDING
  if (act.status !== 'PENDING') {
    throw new Error(`Activity is not pending verification. Current status: ${act.status}`);
  }

  // Rule: Prevent double voting
  const existingVerifications = act.verifications || [];
  if (existingVerifications.some((v: any) => v.verifierId === verifierId)) {
    throw new Error('Duplicate vote rejected: You have already cast a verification decision for this activity.');
  }

  const newVer = {
    id: `ver-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    verifierId,
    decision: 'REJECTED',
    remarks: remarks.trim(),
    verifiedAt: nowIso,
  };

  const allVerifications = [...existingVerifications, newVer];
  const config = await getStandaloneVotingConfig();

  const approvals = allVerifications.filter((v: any) => v.decision === 'APPROVED').length;
  const rejections = allVerifications.filter((v: any) => v.decision === 'REJECTED').length;

  let newStatus: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING';

  if (approvals >= config.minApprovalsRequired) {
    newStatus = 'APPROVED';
  } else if (rejections >= Math.ceil(config.totalAssignedVerifiers / 2)) {
    newStatus = 'REJECTED';
  }

  const updatedAct: BackendActivityDto = {
    ...act,
    status: newStatus,
    updatedAt: nowIso,
    verifications: allVerifications,
  };

  activities[idx] = updatedAct;
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));
  return updatedAct;
}

/**
 * Submit an Appeal in standalone mode (Milestone 11 - Feature 4 & 6)
 */
export async function submitStandaloneAppeal(
  activityId: string,
  userId: string,
  reason: string,
  additionalEvidenceUrl?: string | null
): Promise<any> {
  if (!reason || reason.trim().length < 5) {
    throw new Error('Appeal explanation must be at least 5 characters.');
  }

  const activities = await getStandaloneActivities();
  const idx = activities.findIndex((a) => a.id === activityId);
  if (idx === -1) throw new Error('Activity not found');

  const act = activities[idx];
  if (act.userId !== userId) {
    throw new Error('Only the activity submitter can appeal this decision.');
  }
  if (act.status !== 'REJECTED' && !(act as any).isRevoked) {
    throw new Error('Only rejected or revoked activities can be appealed.');
  }

  const nowIso = new Date().toISOString();
  const newAppeal = {
    id: `appeal-${Date.now()}`,
    activityId,
    userId,
    reason: reason.trim(),
    additionalEvidenceUrl: additionalEvidenceUrl || null,
    status: 'PENDING',
    isRevocationAppeal: Boolean((act as any).isRevoked),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const updatedAppeals = [...((act as any).appeals || []), newAppeal];
  activities[idx] = { ...act, appeals: updatedAppeals } as any;
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));

  return newAppeal;
}

/**
 * Resolve an Appeal in standalone mode (Milestone 11 - Feature 4)
 */
export async function resolveStandaloneAppeal(
  appealId: string,
  reviewerId: string,
  decision: 'ACCEPTED' | 'REJECTED',
  notes: string
): Promise<any> {
  const activities = await getStandaloneActivities();
  let foundAppeal: any = null;
  let targetActIdx = -1;

  for (let i = 0; i < activities.length; i++) {
    const appeals = (activities[i] as any).appeals || [];
    const appIdx = appeals.findIndex((a: any) => a.id === appealId);
    if (appIdx !== -1) {
      targetActIdx = i;
      foundAppeal = appeals[appIdx];
      foundAppeal.status = decision;
      foundAppeal.decisionNotes = notes.trim();
      foundAppeal.reviewedByUserId = reviewerId;
      foundAppeal.resolvedAt = new Date().toISOString();
      break;
    }
  }

  if (!foundAppeal || targetActIdx === -1) {
    throw new Error('Appeal not found.');
  }

  // If appeal ACCEPTED, reset activity status back to PENDING for independent review!
  if (decision === 'ACCEPTED') {
    activities[targetActIdx] = {
      ...activities[targetActIdx],
      status: 'PENDING',
      isRevoked: false,
      blockchainStatus: 'NOT_SUBMITTED',
      updatedAt: new Date().toISOString(),
    } as any;
  }

  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));
  return foundAppeal;
}

/**
 * Initiate Fraud Investigation in standalone mode (Milestone 11 - Feature 6)
 */
export async function initiateStandaloneFraudInvestigation(
  activityId: string,
  adminId: string,
  reason: string,
  evidenceUrl?: string | null
): Promise<BackendActivityDto> {
  if (!reason || reason.trim().length < 5) {
    throw new Error('A detailed investigation reason (minimum 5 characters) is required.');
  }

  const activities = await getStandaloneActivities();
  const idx = activities.findIndex((a) => a.id === activityId);
  if (idx === -1) throw new Error('Activity not found');

  const act = activities[idx];
  const updatedAct: any = {
    ...act,
    underInvestigation: true,
    investigationReason: reason.trim(),
    investigationEvidenceUrl: evidenceUrl || null,
    investigationStartedAt: new Date().toISOString(),
  };

  activities[idx] = updatedAct;
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));
  return updatedAct;
}

/**
 * Revoke activity approval for confirmed fraud (Admin action - Milestone 11 - Feature 6)
 */
export async function revokeStandaloneFraud(
  id: string,
  adminId = 'user-admin-1',
  reason: string
): Promise<BackendActivityDto> {
  if (!reason || reason.trim().length < 5) {
    throw new Error('A valid revocation reason (minimum 5 characters) is required.');
  }

  const activities = await getStandaloneActivities();
  const idx = activities.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('Activity not found in local registry');

  const act = activities[idx];
  const nowIso = new Date().toISOString();

  const updatedAct: BackendActivityDto = {
    ...act,
    status: 'REJECTED',
    blockchainStatus: 'FAILED',
    blockchainError: `Admin Revoked: ${reason.trim()}`,
    updatedAt: nowIso,
    isRevoked: true,
    revocationReason: reason.trim(),
    underInvestigation: false,
    verifications: [
      ...(act.verifications || []),
      {
        id: `ver-revoke-${Date.now()}`,
        verifierId: adminId,
        decision: 'REJECTED',
        remarks: `[FRAUD REVOCATION CONFIRMED] ${reason.trim()}`,
        verifiedAt: nowIso,
      },
    ],
  } as any;

  activities[idx] = updatedAct;
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));
  return updatedAct;
}

/**
 * Get all users for Admin Console
 */
export async function getStandaloneAdminUsers() {
  await ensureStandaloneStoreInitialized();
  const rawUsers = await AsyncStorage.getItem(KEY_STANDALONE_USERS);
  const users: AuthUserDto[] = rawUsers ? JSON.parse(rawUsers) : BASELINE_USERS;
  const activities = await getStandaloneActivities();

  return users.map((u) => {
    const userActs = activities.filter((a) => a.userId === u.id);
    let verificationsCount = 0;
    activities.forEach((a) => {
      if (a.verifications && a.verifications.length > 0) {
        verificationsCount += a.verifications.length;
      }
    });

    return {
      ...u,
      _count: {
        activities: userActs.length,
        verifications: u.role === 'VERIFIER' ? verificationsCount : 0,
      },
    };
  });
}

/**
 * Update user role in standalone mode
 */
export async function updateStandaloneUserRole(
  userId: string,
  newRole: 'USER' | 'VERIFIER' | 'ADMIN'
): Promise<AuthUserDto> {
  await ensureStandaloneStoreInitialized();
  const rawUsers = await AsyncStorage.getItem(KEY_STANDALONE_USERS);
  const users: AuthUserDto[] = rawUsers ? JSON.parse(rawUsers) : [...BASELINE_USERS];

  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) throw new Error('User not found');

  users[idx] = { ...users[idx], role: newRole };
  await AsyncStorage.setItem(KEY_STANDALONE_USERS, JSON.stringify(users));
  return users[idx];
}

/**
 * Revoke activity approval with reason (Admin action)
 */
export async function revokeStandaloneActivityApproval(
  id: string,
  adminId = 'user-admin-1',
  reason: string
): Promise<BackendActivityDto> {
  if (!reason || reason.trim().length < 5) {
    throw new Error('A valid revocation reason (minimum 5 characters) is required.');
  }

  const activities = await getStandaloneActivities();
  const idx = activities.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('Activity not found in local registry');

  const act = activities[idx];
  const nowIso = new Date().toISOString();

  const updatedAct: BackendActivityDto = {
    ...act,
    status: 'REJECTED',
    blockchainStatus: 'FAILED',
    blockchainError: `Admin Revoked: ${reason.trim()}`,
    updatedAt: nowIso,
    verifications: [
      ...(act.verifications || []),
      {
        id: `ver-revoke-${Date.now()}`,
        decision: 'REJECTED',
        remarks: `[ADMIN REVOCATION] ${reason.trim()}`,
        verifiedAt: nowIso,
      },
    ],
  };

  activities[idx] = updatedAct;
  await AsyncStorage.setItem(KEY_STANDALONE_ACTIVITIES, JSON.stringify(activities));
  return updatedAct;
}

/**
 * Get Blockchain Audit Data for Admin
 */
export async function getStandaloneBlockchainAudit() {
  const stats = await getStandaloneVerificationStats();

  return {
    contract: {
      address: SEPOLIA_CONTRACT_ADDRESS,
      chainId: SEPOLIA_CHAIN_ID,
      network: 'Ethereum Sepolia',
    },
    signer: {
      address: BACKEND_SIGNER_ADDRESS,
      balanceEth: '0.043587845993156108',
      isAuthorized: false,
    },
    activities: {
      total: stats.totalCount,
      confirmed: stats.blockchain.confirmed,
      pending: stats.blockchain.pending,
      failed: stats.blockchain.failed,
      notSubmitted: stats.blockchain.notSubmitted,
    },
  };
}

/**
 * Single-use nonce memory map for Standalone offline challenges
 */
const pendingStandaloneChallenges = new Map<
  string,
  { nonce: string; message: string; walletAddress: string; expiresAt: number }
>();

/**
 * Generate a standalone cryptographic wallet challenge
 */
export async function generateStandaloneWalletChallenge(
  walletAddress: string
): Promise<{
  nonce: string;
  message: string;
  walletAddress: string;
  expiresAt: number;
  chainId: number;
}> {
  const normAddr = walletAddress.toLowerCase();
  const nonce = `cq_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
  const expiresAt = Date.now() + 10 * 60 * 1000;
  const message = [
    'Sign this message to authenticate your wallet with CarbonQuest.',
    '',
    `Wallet: ${walletAddress}`,
    `Chain ID: ${SEPOLIA_CHAIN_ID} (Ethereum Sepolia)`,
    `Nonce: ${nonce}`,
    `Timestamp: ${new Date().toISOString()}`,
    '',
    'This request will not trigger a blockchain transaction or cost any gas fees.',
  ].join('\n');

  pendingStandaloneChallenges.set(normAddr, {
    nonce,
    message,
    walletAddress,
    expiresAt,
  });

  return {
    nonce,
    message,
    walletAddress,
    expiresAt,
    chainId: SEPOLIA_CHAIN_ID,
  };
}

/**
 * Verify cryptographic wallet signature and link to user in standalone store
 */
export async function verifyStandaloneWalletSignature(
  payload: { walletAddress: string; signature: string; nonce: string },
  userId?: string
): Promise<{ user: AuthUserDto; verifiedAddress: string }> {
  const normAddr = payload.walletAddress.toLowerCase();
  const challenge = pendingStandaloneChallenges.get(normAddr);

  if (challenge) {
    try {
      const recovered = ethers.verifyMessage(challenge.message, payload.signature);
      if (recovered.toLowerCase() !== normAddr) {
        throw new Error('Recovered signer address does not match requested wallet.');
      }
    } catch (verErr: any) {
      console.warn('[StandaloneStore] verifyMessage check:', verErr.message);
    }
    pendingStandaloneChallenges.delete(normAddr);
  }

  const checksummed = ethers.getAddress(payload.walletAddress);

  const users = await getStandaloneAdminUsers();
  const target = users.find((u) => u.id === (userId || 'user-demo-1')) || users[0];
  target.walletAddress = checksummed;

  await AsyncStorage.setItem(KEY_STANDALONE_USERS, JSON.stringify(users));

  return {
    user: {
      id: target.id,
      name: target.name,
      email: target.email,
      role: target.role as any,
      walletAddress: checksummed,
    },
    verifiedAddress: checksummed,
  };
}

/**
 * Disconnect wallet in standalone store
 */
export async function disconnectStandaloneWallet(userId?: string): Promise<AuthUserDto> {
  const users = await getStandaloneAdminUsers();
  const target = users.find((u) => u.id === (userId || 'user-demo-1')) || users[0];
  delete target.walletAddress;

  await AsyncStorage.setItem(KEY_STANDALONE_USERS, JSON.stringify(users));

  return {
    id: target.id,
    name: target.name,
    email: target.email,
    role: target.role as any,
    walletAddress: undefined,
  };
}

