/**
 * CarbonQuest StatCard Component
 * Reusable card displaying an environmental key performance metric with trend.
 */

import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Card } from '@/components/common/Card';
import { Text, Caption } from '@/components/common/Typography';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardStatisticItem } from '@/types/dashboard';

export interface StatCardProps {
  item: DashboardStatisticItem;
  onPress?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({ item, onPress }) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  return (
    <Card variant="elevated" onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconWrapper,
            { backgroundColor: 'rgba(16, 185, 129, 0.12)' },
          ]}
        >
          <Ionicons
            name={item.iconName}
            size={moderateScale(iconSizes.sm)}
            color={theme.primary}
          />
        </View>

        <View style={styles.trendContainer}>
          <Text
            style={[
              styles.trendText,
              { color: item.trendPositive ? theme.status.success : theme.textSecondary },
            ]}
          >
            {item.trendText}
          </Text>
        </View>
      </View>

      <View style={styles.valueRow}>
        <Text bold style={styles.valueText}>
          {item.value}
        </Text>
        {item.unit && (
          <Caption style={styles.unitText}>{item.unit}</Caption>
        )}
      </View>

      <Caption style={styles.labelText}>{item.label}</Caption>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  iconWrapper: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendContainer: {
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginBottom: 2,
  },
  valueText: {
    fontSize: 24,
    letterSpacing: -0.5,
  },
  unitText: {
    fontSize: 12,
    fontWeight: '700',
  },
  labelText: {
    fontSize: 12,
  },
});

export default StatCard;
