/**
 * CarbonQuest Navigation Header
 * Clean top bar showing brand identity, status badge, and theme switcher.
 */

import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Heading, Caption } from '@/components/common/Typography';
import { Badge, BadgeVariant } from '@/components/common/Badge';
import { spacing, radius, iconSizes } from '@/constants/spacing';

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  badgeLabel?: string;
  badgeVariant?: BadgeVariant;
  showThemeToggle?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title = 'CarbonQuest',
  subtitle,
  badgeLabel,
  badgeVariant = 'success',
  showThemeToggle = true,
}) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const { moderateScale } = useResponsive();

  return (
    <View style={[styles.container, { borderBottomColor: theme.border }]}>
      <View style={styles.titleColumn}>
        <View style={styles.brandRow}>
          <Heading level={2} style={styles.title}>
            {title}
          </Heading>
          {badgeLabel && (
            <Badge label={badgeLabel} variant={badgeVariant} style={styles.badge} />
          )}
        </View>
        {subtitle && <Caption style={styles.subtitle}>{subtitle}</Caption>}
      </View>

      {showThemeToggle && (
        <Pressable
          onPress={toggleTheme}
          accessibilityRole="button"
          accessibilityLabel="Toggle light and dark theme"
          style={({ pressed }) => [
            styles.iconButton,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={moderateScale(iconSizes.sm)}
            color={isDark ? theme.status.warning : theme.primary}
          />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  titleColumn: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  title: {
    marginRight: spacing.sm,
  },
  badge: {
    marginVertical: 2,
  },
  subtitle: {
    marginTop: 2,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.md,
  },
});

export default Header;
