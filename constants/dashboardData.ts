/**
 * CarbonQuest Clean Baseline Dashboard Data
 * Ready for real user contributions and real database metrics.
 */

import {
  DashboardImpactScore,
  DashboardStatisticItem,
  DashboardActivity,
  DashboardUserData,
} from '@/types/dashboard';

export const DEMO_USER: DashboardUserData = {
  displayName: 'Participant',
  tagline: 'CarbonQuest Pioneer • Environmental Contributor',
  tierLabel: 'Tier 1 Explorer',
  unreadNotificationsCount: 0,
};

export const DEMO_IMPACT_SCORE: DashboardImpactScore = {
  score: 0,
  maxScore: 1000,
  tier: 'Seedling Pioneer',
  verifiedActivitiesCount: 0,
  co2EquivalentOffsetKg: 0,
  progressPercentage: 0,
  nextTierTitle: 'Sprout Guardian',
  pointsToNextTier: 100,
};

export const DEMO_STATISTICS: DashboardStatisticItem[] = [
  {
    id: 'stat-verified',
    label: 'Verified Activities',
    value: 0,
    trendText: '0 pending',
    trendPositive: true,
    iconName: 'checkmark-done-circle',
  },
  {
    id: 'stat-points',
    label: 'Green Points Earned',
    value: '0',
    unit: 'PTS',
    trendText: 'Submit activity to earn points',
    trendPositive: true,
    iconName: 'leaf',
  },
  {
    id: 'stat-campaigns',
    label: 'Total Submissions',
    value: 0,
    trendText: 'All real database logs',
    trendPositive: true,
    iconName: 'globe-outline',
  },
];

export const DEMO_RECENT_ACTIVITIES: DashboardActivity[] = [];

export const DEMO_NOTIFICATIONS: Array<{
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  icon: string;
}> = [];

export const DEMO_ACHIEVEMENTS = [
  {
    id: 'ach-1',
    title: 'First Verified Step',
    description: 'Submit your first verified environmental activity on CarbonQuest.',
    icon: 'trophy',
    color: '#10B981',
    progress: '0/1',
    completed: false,
  },
  {
    id: 'ach-2',
    title: 'Decentralized Anchor',
    description: 'Anchor a verified activity to Ethereum Sepolia.',
    icon: 'cube',
    color: '#8299F8',
    progress: '0/1',
    completed: false,
  },
  {
    id: 'ach-3',
    title: 'Century Guardian',
    description: 'Avoid 100 kg of CO2 equivalent through certified actions.',
    icon: 'leaf',
    color: '#F59E0B',
    progress: '0/100',
    completed: false,
  },
];

export const DEMO_CAMPAIGNS = [
  {
    id: 'camp-1',
    title: 'Global Reforestation Initiative',
    description: 'Submit GPS-verified tree planting activities to contribute to global carbon sinks.',
    participants: 120,
    target: '10,000 Trees',
    progress: 0.15,
    tag: 'Reforestation',
    color: '#10B981',
  },
  {
    id: 'camp-2',
    title: 'Urban Clean Transit Challenge',
    description: 'Replace fossil fuel vehicle commutes with zero-emission walking, biking, or electric transit.',
    participants: 85,
    target: '5,000 km',
    progress: 0.22,
    tag: 'Mobility',
    color: '#3B82F6',
  },
];
