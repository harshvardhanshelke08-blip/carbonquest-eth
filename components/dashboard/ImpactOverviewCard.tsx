/**
 * CarbonQuest ImpactOverviewCard Component
 * Prominently presents the user's aggregate environmental impact score,
 * verified activities count, CO2e offset estimate, and tier progress bar.
 */

import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Heading, Subheading, Text, Caption } from '@/components/common/Typography';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardImpactScore } from '@/types/dashboard';

export interface ImpactOverviewCardProps {
  impact: DashboardImpactScore;
  onPressDetails?: () => void;
}

export const ImpactOverviewCard: React.FC<ImpactOverviewCardProps> = ({
  impact,
  onPressDetails,
}) => {
  const { theme } = useTheme();
  const { moderateScale, isSmallDevice } = useResponsive();
  const router = useRouter();

  const handleDetailsPress = () => {
    if (onPressDetails) {
      onPressDetails();
    } else {
      router.push('/impact');
    }
  };

  return (
    <Card variant="accent" style={styles.card}>
      {/* Top Card Header */}
      <View style={styles.topRow}>
        <View style={styles.headerTitleGroup}>
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: 'rgba(16, 185, 129, 0.15)' },
            ]}
          >
            <Ionicons name="shield-checkmark" size={moderateScale(18)} color={theme.primary} />
          </View>
          <View>
            <Caption style={styles.cardLabel}>Environmental Impact Score</Caption>
            <Subheading style={styles.tierName}>{impact.tier}</Subheading>
          </View>
        </View>

        <Badge label="Verified Tier" variant="success" />
      </View>

      {/* Main Impact Score Counter */}
      <View style={styles.scoreRow}>
        <View style={styles.scoreNumberCol}>
          <Heading level={1} style={styles.scoreNumber}>
            {impact.score}
          </Heading>
          <Text variant="secondary" style={styles.maxScoreText}>
            / {impact.maxScore} pts
          </Text>
        </View>

        <View style={styles.percentBadge}>
          <Ionicons name="trending-up" size={moderateScale(14)} color={theme.primary} />
          <Text bold style={[styles.percentText, { color: theme.primary }]}>
            {impact.progressPercentage}%
          </Text>
        </View>
      </View>

      {/* Visual Progress Bar */}
      <View style={styles.progressSection}>
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: theme.primary,
                width: `${Math.min(Math.max(impact.progressPercentage, 0), 100)}%`,
              },
            ]}
          />
        </View>

        <View style={styles.progressMilestoneRow}>
          <Caption style={styles.milestoneCaption}>
            {impact.pointsToNextTier} pts to {impact.nextTierTitle}
          </Caption>
          <Caption style={styles.milestoneTarget}>Next: 1000</Caption>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

      {/* Metrics Row: Total Activities & CO2e Offset */}
      <View style={styles.metricsRow}>
        <View style={styles.metricItem}>
          <View style={styles.metricIconRow}>
            <Ionicons
              name="checkmark-circle-outline"
              size={moderateScale(iconSizes.sm)}
              color={theme.primary}
            />
            <Caption style={styles.metricLabel}>Verified Activities</Caption>
          </View>
          <Text bold style={styles.metricValue}>
            {impact.verifiedActivitiesCount}
          </Text>
        </View>

        <View style={[styles.metricDivider, { backgroundColor: theme.borderLight }]} />

        <View style={styles.metricItem}>
          <View style={styles.metricIconRow}>
            <Ionicons
              name="cloud-done-outline"
              size={moderateScale(iconSizes.sm)}
              color={theme.primary}
            />
            <Caption style={styles.metricLabel}>Est. CO₂e Impact</Caption>
          </View>
          <Text bold style={styles.metricValue}>
            {impact.co2EquivalentOffsetKg.toLocaleString()} kg
          </Text>
        </View>
      </View>

      {/* View Details Interactive CTA */}
      <Pressable
        onPress={handleDetailsPress}
        accessibilityRole="button"
        accessibilityLabel="View full impact breakdown"
        style={({ pressed }) => [
          styles.footerAction,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <Text style={[styles.footerActionText, { color: theme.primary }]}>
          View Detailed Impact Analysis
        </Text>
        <Ionicons name="arrow-forward" size={moderateScale(14)} color={theme.primary} />
      </Pressable>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.base,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  cardLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 10,
  },
  tierName: {
    marginTop: 1,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: spacing.sm,
  },
  scoreNumberCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreNumber: {
    fontSize: 38,
    lineHeight: 44,
    marginRight: spacing.xs,
  },
  maxScoreText: {
    fontSize: 14,
  },
  percentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.full,
    gap: 4,
  },
  percentText: {
    fontSize: 12,
  },
  progressSection: {
    marginBottom: spacing.md,
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  progressMilestoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  milestoneCaption: {
    fontSize: 11,
  },
  milestoneTarget: {
    fontSize: 11,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.sm,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: spacing.xs,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 11,
  },
  metricValue: {
    fontSize: 18,
    marginTop: 2,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 32,
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.xs,
  },
  footerActionText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default ImpactOverviewCard;
