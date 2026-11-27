/**
 * CarbonQuest Badge Component
 * Small pill badge for status tags, environmental impact indicators, and network labels.
 */

import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { radius, spacing } from '@/constants/spacing';
import { fontSizes, fontWeights } from '@/constants/typography';

export type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'eth' | 'neutral';

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'success',
  style,
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  const getVariantStyles = () => {
    switch (variant) {
      case 'warning':
        return {
          bg: 'rgba(245, 158, 11, 0.15)',
          border: 'rgba(245, 158, 11, 0.35)',
          text: theme.status.warning,
        };
      case 'error':
        return {
          bg: 'rgba(239, 68, 68, 0.15)',
          border: 'rgba(239, 68, 68, 0.35)',
          text: theme.status.error,
        };
      case 'info':
        return {
          bg: 'rgba(14, 165, 233, 0.15)',
          border: 'rgba(14, 165, 233, 0.35)',
          text: theme.status.info,
        };
      case 'eth':
        return {
          bg: 'rgba(98, 126, 234, 0.15)',
          border: 'rgba(98, 126, 234, 0.35)',
          text: '#8299F8',
        };
      case 'neutral':
        return {
          bg: theme.surfaceElevated,
          border: theme.border,
          text: theme.textSecondary,
        };
      case 'success':
      default:
        return {
          bg: 'rgba(16, 185, 129, 0.15)',
          border: 'rgba(16, 185, 129, 0.35)',
          text: theme.primary,
        };
    }
  };

  const currentVariant = getVariantStyles();

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: currentVariant.bg,
          borderColor: currentVariant.border,
          paddingHorizontal: moderateScale(spacing.sm),
          paddingVertical: moderateScale(spacing.xxs + 1),
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: currentVariant.text,
            fontSize: moderateScale(fontSizes.caption),
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: radius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    fontWeight: fontWeights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

export default Badge;
