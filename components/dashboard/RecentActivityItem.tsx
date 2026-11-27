/**
 * CarbonQuest RecentActivityItem Component
 * Activity card displaying category icon, timestamp, verification status, and carbon impact.
 */

import React from 'react';
import { View, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Card } from '@/components/common/Card';
import { Badge, BadgeVariant } from '@/components/common/Badge';
import { Text, Caption } from '@/components/common/Typography';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardActivity, ActivityCategory } from '@/types/dashboard';

export interface RecentActivityItemProps {
  activity: DashboardActivity;
  onPress?: (activity: DashboardActivity) => void;
}

export const RecentActivityItem: React.FC<RecentActivityItemProps> = ({
  activity,
  onPress,
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  const getCategoryColor = (category: ActivityCategory) => {
    switch (category) {
      case 'tree_plantation':
      case 'reforestation':
        return {
          bg: 'rgba(16, 185, 129, 0.15)',
          color: theme.primary,
        };
      case 'renewable_energy':
      case 'clean_energy':
        return {
          bg: 'rgba(245, 158, 11, 0.15)',
          color: theme.status.warning,
        };
      case 'public_transport':
      case 'mobility':
        return {
          bg: 'rgba(14, 165, 233, 0.15)',
          color: theme.status.info,
        };
      case 'water_conservation':
      case 'plastic_cleanup':
      case 'conservation':
        return {
          bg: 'rgba(56, 189, 248, 0.15)',
          color: '#38BDF8',
        };
      case 'waste_recycling':
      case 'recycling':
        return {
          bg: 'rgba(16, 185, 129, 0.12)',
          color: theme.primary,
        };
      case 'other_green':
      default:
        return {
          bg: 'rgba(132, 169, 140, 0.15)',
          color: theme.textSecondary,
        };
    }
  };

  const getStatusBadgeVariant = (status: DashboardActivity['status']): BadgeVariant => {
    switch (status) {
      case 'verified':
        return 'success';
      case 'rejected':
        return 'error';
      case 'in_review':
        return 'warning';
      case 'pending':
        return 'warning';
      default:
        return 'neutral';
    }
  };

  const getStatusLabel = (status: DashboardActivity['status']): string => {
    switch (status) {
      case 'verified':
        return 'Verified';
      case 'rejected':
        return 'Rejected';
      case 'in_review':
        return 'In Review';
      case 'pending':
      default:
        return 'Pending Verification';
    }
  };

  const categoryStyle = getCategoryColor(activity.category);

  return (
    <Card
      variant="elevated"
      onPress={() => onPress && onPress(activity)}
      style={styles.card}
    >
      <View style={styles.contentRow}>
        {/* Category Icon Badge or Photo Thumbnail */}
        {activity.photoUri ? (
          <View style={styles.thumbnailContainer}>
            <Image
              source={{ uri: activity.photoUri }}
              style={styles.thumbnailImage}
              resizeMode="cover"
            />
            <View
              style={[
                styles.thumbnailIconOverlay,
                { backgroundColor: categoryStyle.bg },
              ]}
            >
              <Ionicons
                name={activity.iconName}
                size={moderateScale(12)}
                color={categoryStyle.color}
              />
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: categoryStyle.bg },
            ]}
          >
            <Ionicons
              name={activity.iconName}
              size={moderateScale(20)}
              color={categoryStyle.color}
            />
          </View>
        )}

        {/* Center Details Column */}
        <View style={styles.textCol}>
          <View style={styles.titleRow}>
            <Text bold numberOfLines={1} style={styles.titleText}>
              {activity.title}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Caption style={styles.categoryCaption}>
              {activity.categoryLabel}
            </Caption>
            <Caption style={styles.dotSeparator}>•</Caption>
            <Caption style={styles.dateCaption}>{activity.date}</Caption>
          </View>

          {activity.location ? (
            <Caption numberOfLines={1} style={styles.locationCaption}>
              📍 {activity.location}
            </Caption>
          ) : null}
        </View>

        {/* Right Status & Metric Column */}
        <View style={styles.rightCol}>
          {activity.isLocalOnly ? (
            <Badge
              label="Local Record"
              variant="neutral"
              style={styles.statusBadge}
            />
          ) : (
            <Badge
              label={getStatusLabel(activity.status)}
              variant={getStatusBadgeVariant(activity.status)}
              style={styles.statusBadge}
            />
          )}

          {activity.blockchainStatus === 'CONFIRMED' ? (
            <Badge
              label="⚡ On-Chain"
              variant="success"
              style={styles.blockchainBadge}
            />
          ) : activity.blockchainStatus === 'FAILED' ? (
            <Badge
              label="Chain Pending"
              variant="warning"
              style={styles.blockchainBadge}
            />
          ) : null}

          <View style={styles.impactPill}>
            <Text bold style={[styles.impactValue, { color: theme.primary }]}>
              {activity.impactValue}
            </Text>
          </View>

          {activity.points ? (
            <Caption style={styles.pointsText}>+{activity.points} pts</Caption>
          ) : null}
        </View>
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  thumbnailContainer: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    overflow: 'hidden',
    position: 'relative',
    marginRight: spacing.md,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailIconOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    padding: 2,
    borderTopLeftRadius: radius.xs,
  },
  textCol: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  titleRow: {
    marginBottom: 2,
  },
  titleText: {
    fontSize: 14,
    letterSpacing: -0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  categoryCaption: {
    fontSize: 11,
    fontWeight: '600',
  },
  dotSeparator: {
    marginHorizontal: 4,
    fontSize: 10,
  },
  dateCaption: {
    fontSize: 11,
  },
  locationCaption: {
    fontSize: 10,
  },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  statusBadge: {
    marginBottom: 4,
  },
  blockchainBadge: {
    marginBottom: 3,
  },
  impactPill: {
    marginTop: 2,
  },
  impactValue: {
    fontSize: 12,
  },
  pointsText: {
    fontSize: 10,
    marginTop: 1,
  },
});

export default RecentActivityItem;
