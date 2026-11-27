/**
 * CarbonQuest StatGrid Component
 * Responsive container for the 3 distinct dashboard environmental statistics cards.
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useResponsive } from '@/hooks/useResponsive';
import { StatCard } from './StatCard';
import { spacing } from '@/constants/spacing';
import { DashboardStatisticItem } from '@/types/dashboard';

export interface StatGridProps {
  statistics: DashboardStatisticItem[];
  onPressItem?: (item: DashboardStatisticItem) => void;
}

export const StatGrid: React.FC<StatGridProps> = ({ statistics, onPressItem }) => {
  const { isTablet } = useResponsive();

  return (
    <View style={[styles.grid, isTablet && styles.gridTablet]}>
      {statistics.map((stat) => (
        <View
          key={stat.id}
          style={[styles.col, isTablet && styles.colTablet]}
        >
          <StatCard
            item={stat}
            onPress={() => onPressItem && onPressItem(stat)}
          />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    gap: spacing.sm,
    marginBottom: spacing.base,
  },
  gridTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  col: {
    width: '100%',
  },
  colTablet: {
    flex: 1,
    minWidth: '30%',
  },
});

export default StatGrid;
