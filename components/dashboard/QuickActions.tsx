/**
 * CarbonQuest QuickActions Component
 * Action triggers for logging eco activities, checking achievements, and exploring campaigns.
 */

import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Text, Caption } from '@/components/common/Typography';
import { spacing, radius, iconSizes } from '@/constants/spacing';

export interface QuickActionsProps {
  onSubmitActivity: () => void;
  onViewAchievements: () => void;
  onExploreCampaigns: () => void;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  onSubmitActivity,
  onViewAchievements,
  onExploreCampaigns,
}) => {
  const { theme } = useTheme();
  const { moderateScale, isTablet } = useResponsive();

  return (
    <View style={styles.container}>
      {/* Primary Hero Action: Submit Green Activity */}
      <Pressable
        onPress={onSubmitActivity}
        accessibilityRole="button"
        accessibilityLabel="Submit a green activity"
        style={({ pressed }) => [
          styles.primaryAction,
          {
            backgroundColor: theme.primary,
            opacity: pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <View style={styles.primaryLeft}>
          <View
            style={[
              styles.primaryIconBadge,
              { backgroundColor: 'rgba(255, 255, 255, 0.2)' },
            ]}
          >
            <Ionicons
              name="add-circle"
              size={moderateScale(24)}
              color={theme.textInverse}
            />
          </View>
          <View style={styles.primaryTextCol}>
            <Text bold style={[styles.primaryTitle, { color: theme.textInverse }]}>
              Submit Green Activity
            </Text>
            <Caption style={[styles.primarySubtitle, { color: theme.textInverse, opacity: 0.9 }]}>
              Log verified carbon reductions & earn points
            </Caption>
          </View>
        </View>

        <Ionicons
          name="chevron-forward"
          size={moderateScale(iconSizes.sm)}
          color={theme.textInverse}
        />
      </Pressable>

      {/* Secondary Actions Row */}
      <View style={[styles.secondaryRow, isTablet && styles.secondaryRowTablet]}>
        {/* View Achievements */}
        <Pressable
          onPress={onViewAchievements}
          accessibilityRole="button"
          accessibilityLabel="View achievements"
          style={({ pressed }) => [
            styles.secondaryAction,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.secondaryIconWrapper,
              { backgroundColor: 'rgba(245, 158, 11, 0.12)' },
            ]}
          >
            <Ionicons
              name="trophy"
              size={moderateScale(18)}
              color={theme.status.warning}
            />
          </View>
          <View style={styles.secondaryTextCol}>
            <Text bold style={styles.secondaryTitle}>
              Achievements
            </Text>
            <Caption style={styles.secondarySubtitle}>Badges & Trophies</Caption>
          </View>
          <Ionicons
            name="arrow-forward"
            size={moderateScale(14)}
            color={theme.textSecondary}
          />
        </Pressable>

        {/* Explore Campaigns */}
        <Pressable
          onPress={onExploreCampaigns}
          accessibilityRole="button"
          accessibilityLabel="Explore environmental campaigns"
          style={({ pressed }) => [
            styles.secondaryAction,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.secondaryIconWrapper,
              { backgroundColor: 'rgba(14, 165, 233, 0.12)' },
            ]}
          >
            <Ionicons
              name="compass"
              size={moderateScale(18)}
              color={theme.status.info}
            />
          </View>
          <View style={styles.secondaryTextCol}>
            <Text bold style={styles.secondaryTitle}>
              Campaigns
            </Text>
            <Caption style={styles.secondarySubtitle}>Join Initiatives</Caption>
          </View>
          <Ionicons
            name="arrow-forward"
            size={moderateScale(14)}
            color={theme.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.base,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
  },
  primaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  primaryIconBadge: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  primaryTextCol: {
    flex: 1,
  },
  primaryTitle: {
    fontSize: 16,
    marginBottom: 2,
  },
  primarySubtitle: {
    fontSize: 12,
  },
  secondaryRow: {
    flexDirection: 'column',
    gap: spacing.sm,
  },
  secondaryRowTablet: {
    flexDirection: 'row',
  },
  secondaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  secondaryIconWrapper: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  secondaryTextCol: {
    flex: 1,
  },
  secondaryTitle: {
    fontSize: 14,
  },
  secondarySubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
});

export default QuickActions;
