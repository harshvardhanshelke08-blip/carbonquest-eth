/**
 * CarbonQuest RecentActivitiesSection Component
 * Encapsulates the activity feed with filter tabs, loading, empty states, and item rendering.
 */

import React, { useState } from 'react';
import { View, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Heading, Caption, Text } from '@/components/common/Typography';
import { Badge } from '@/components/common/Badge';
import { RecentActivityItem } from './RecentActivityItem';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardActivity } from '@/types/dashboard';

export interface RecentActivitiesSectionProps {
  activities: DashboardActivity[];
  isLoading?: boolean;
  onSelectActivity: (activity: DashboardActivity) => void;
  onViewAll?: () => void;
  onRefresh?: () => void;
}

type FilterOption = 'all' | 'verified' | 'pending';

export const RecentActivitiesSection: React.FC<RecentActivitiesSectionProps> = ({
  activities,
  isLoading = false,
  onSelectActivity,
  onViewAll,
  onRefresh,
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const [filter, setFilter] = useState<FilterOption>('all');

  const filteredActivities = activities.filter((act) => {
    if (filter === 'verified') return act.status === 'verified';
    if (filter === 'pending') return act.status === 'pending' || act.status === 'in_review';
    return true;
  });

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Heading level={3} style={styles.sectionTitle}>
            Recent Eco Activities
          </Heading>
          <Badge label={`${activities.length} Total`} variant="neutral" style={styles.countBadge} />
        </View>

        <View style={styles.headerActions}>
          {onRefresh && (
            <Pressable
              onPress={onRefresh}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Refresh activities from database"
              style={({ pressed }) => [
                styles.refreshBtn,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons
                name="refresh"
                size={moderateScale(14)}
                color={theme.primary}
              />
            </Pressable>
          )}

          {onViewAll && (
            <Pressable onPress={onViewAll} hitSlop={8}>
              <Text bold style={[styles.viewAllText, { color: theme.primary }]}>
                See All
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filtersRow}>
        {(['all', 'verified', 'pending'] as const).map((opt) => {
          const isActive = filter === opt;
          const label =
            opt === 'all'
              ? 'All Activities'
              : opt === 'verified'
              ? 'Verified'
              : 'Pending Verification';
          return (
            <Pressable
              key={opt}
              onPress={() => setFilter(opt)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              style={[
                styles.filterPill,
                {
                  backgroundColor: isActive ? theme.primary : theme.surfaceElevated,
                  borderColor: isActive ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: isActive ? theme.textInverse : theme.textSecondary },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Loading State */}
      {isLoading && activities.length === 0 ? (
        <View
          style={[
            styles.stateBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>
            Loading activities from PostgreSQL database...
          </Text>
        </View>
      ) : filteredActivities.length === 0 ? (
        /* Empty State */
        <View
          style={[
            styles.stateBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View
            style={[
              styles.emptyIconCircle,
              { backgroundColor: 'rgba(16, 185, 129, 0.12)' },
            ]}
          >
            <Ionicons
              name="leaf-outline"
              size={moderateScale(28)}
              color={theme.primary}
            />
          </View>
          <Text bold style={styles.emptyTitle}>
            No Activities in this View
          </Text>
          <Caption align="center" style={styles.emptySubtitle}>
            {filter === 'pending'
              ? 'You have no activities currently pending verification.'
              : 'No environmental activities match the selected filter. Submit a green activity above to get started!'}
          </Caption>
        </View>
      ) : (
        /* Activities List */
        filteredActivities.map((activity) => (
          <RecentActivityItem
            key={activity.id}
            activity={activity}
            onPress={onSelectActivity}
          />
        ))
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    marginVertical: 0,
  },
  countBadge: {
    marginVertical: 0,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  refreshBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewAllText: {
    fontSize: 13,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    marginBottom: spacing.md,
    flexWrap: 'wrap',
  },
  filterPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stateBox: {
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateText: {
    marginTop: spacing.sm,
    fontSize: 13,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontSize: 14,
    marginBottom: 2,
  },
  emptySubtitle: {
    fontSize: 12,
    maxWidth: 280,
    lineHeight: 18,
  },
});

export default RecentActivitiesSection;
