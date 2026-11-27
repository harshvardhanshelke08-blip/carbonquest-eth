/**
 * CarbonQuest Dashboard & Activity Types
 * Type definitions for the Home/Overview dashboard and Activity Submission module.
 */

import { Ionicons } from '@expo/vector-icons';

export type ActivityCategory =
  | 'tree_plantation'
  | 'waste_recycling'
  | 'plastic_cleanup'
  | 'renewable_energy'
  | 'water_conservation'
  | 'public_transport'
  | 'other_green'
  // Legacy aliases for backward compatibility with existing demo data
  | 'reforestation'
  | 'clean_energy'
  | 'recycling'
  | 'mobility'
  | 'conservation';

export type ActivityStatus = 'verified' | 'pending' | 'in_review' | 'rejected';
export type BlockchainStatus = 'NOT_SUBMITTED' | 'PENDING' | 'CONFIRMED' | 'FAILED';

export interface DashboardActivity {
  id: string;
  title: string;
  category: ActivityCategory;
  categoryLabel: string;
  date: string;
  status: ActivityStatus;
  impactValue: string;
  points: number;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  location?: string;
  description?: string;
  photoUri?: string;
  evidenceType?: 'local_device' | 'remote_url' | 'none';
  isLocalOnly?: boolean;
  createdAt?: number;

  // Blockchain metadata (Milestone 9 - Ethereum Sepolia)
  blockchainStatus?: BlockchainStatus;
  onChainActivityId?: string | null;
  evidenceHash?: string | null;
  categoryHash?: string | null;
  transactionHash?: string | null;
  contractAddress?: string | null;
  chainId?: number | null;
  blockNumber?: number | null;
  blockchainSubmittedAt?: string | null;
  blockchainConfirmedAt?: string | null;
  blockchainError?: string | null;

  // Governance, Voting & Revocation (Milestone 11)
  underInvestigation?: boolean;
  investigationReason?: string | null;
  isRevoked?: boolean;
  revocationReason?: string | null;
  revocationTxHash?: string | null;
  verifications?: Array<{
    id: string;
    verifierId?: string;
    decision: string;
    remarks: string | null;
    verifiedAt: string;
    verifier?: { id: string; name: string; email: string };
  }>;
  appeals?: Array<{
    id: string;
    reason: string;
    status: 'PENDING' | 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED';
    decisionNotes?: string | null;
    createdAt: string;
    isRevocationAppeal?: boolean;
  }>;
  tally?: {
    approvals: number;
    rejections: number;
    totalVotes: number;
    minApprovalsRequired: number;
    totalAssignedVerifiers: number;
    status: string;
    eligibleForRegistration: boolean;
    isConsensusReached: boolean;
  };
}

export interface DashboardImpactScore {
  score: number;
  maxScore: number;
  tier: string;
  verifiedActivitiesCount: number;
  co2EquivalentOffsetKg: number;
  progressPercentage: number;
  nextTierTitle: string;
  pointsToNextTier: number;
}

export interface DashboardStatisticItem {
  id: string;
  label: string;
  value: string | number;
  unit?: string;
  trendText: string;
  trendPositive: boolean;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
}

export interface DashboardUserData {
  displayName: string;
  tagline: string;
  tierLabel: string;
  unreadNotificationsCount: number;
}

export interface ActivitySubmissionForm {
  category: ActivityCategory | '';
  title: string;
  description: string;
  date: string;
  location: string;
  photoUri: string | null;
}

export interface ActivitySubmissionErrors {
  category?: string;
  title?: string;
  description?: string;
  date?: string;
  location?: string;
  photoUri?: string;
}
