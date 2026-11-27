/**
 * CarbonQuest CategoryPicker Component
 * Renders the 7 official environmental activity categories with selection state.
 */

import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Text, Caption } from '@/components/common/Typography';
import { spacing, radius } from '@/constants/spacing';
import { ACTIVITY_CATEGORIES } from '@/constants/categories';
import { ActivityCategory } from '@/types/dashboard';

export interface CategoryPickerProps {
  selectedCategory: ActivityCategory | '';
  onSelectCategory: (category: ActivityCategory) => void;
  error?: string;
}

export const CategoryPicker: React.FC<CategoryPickerProps> = ({
  selectedCategory,
  onSelectCategory,
  error,
}) => {
  const { theme } = useTheme();
  const { moderateScale, isTablet } = useResponsive();

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text bold style={styles.sectionLabel}>
          1. SELECT ACTIVITY CATEGORY <Text style={{ color: theme.status.error }}>*</Text>
        </Text>
      </View>

      <View style={[styles.grid, isTablet && styles.gridTablet]}>
        {ACTIVITY_CATEGORIES.map((category) => {
          const isSelected = selectedCategory === category.id;
          return (
            <Pressable
              key={category.id}
              onPress={() => onSelectCategory(category.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.categoryCard,
                {
                  backgroundColor: isSelected
                    ? theme.primaryGlow
                    : theme.surfaceElevated,
                  borderColor: isSelected ? theme.primary : theme.border,
                  opacity: pressed ? 0.85 : 1,
                  transform: [{ scale: pressed ? 0.99 : 1 }],
                },
                isTablet && styles.categoryCardTablet,
              ]}
            >
              <View
                style={[
                  styles.iconContainer,
                  {
                    backgroundColor: isSelected
                      ? theme.primary
                      : 'rgba(16, 185, 129, 0.12)',
                  },
                ]}
              >
                <Ionicons
                  name={category.icon}
                  size={moderateScale(20)}
                  color={isSelected ? theme.textInverse : theme.primary}
                />
              </View>

              <View style={styles.textContainer}>
                <View style={styles.titleRow}>
                  <Text
                    bold
                    style={[
                      styles.categoryTitle,
                      { color: isSelected ? theme.primary : theme.textPrimary },
                    ]}
                  >
                    {category.label}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={moderateScale(16)}
                      color={theme.primary}
                    />
                  )}
                </View>
                <Caption numberOfLines={1} style={styles.categoryDesc}>
                  {category.description}
                </Caption>
              </View>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={moderateScale(14)} color={theme.status.error} />
          <Caption style={[styles.errorText, { color: theme.status.error }]}>
            {error}
          </Caption>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.base,
  },
  headerRow: {
    marginBottom: spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  grid: {
    gap: spacing.xs + 2,
  },
  gridTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  categoryCardTablet: {
    width: '49%',
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  textContainer: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 1,
  },
  categoryTitle: {
    fontSize: 14,
  },
  categoryDesc: {
    fontSize: 11,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  errorText: {
    fontSize: 12,
  },
});

export default CategoryPicker;
