/**
 * CarbonQuest Button Component
 * Accessible, customizable action button supporting environmental styling,
 * tactile press states, and responsive metrics.
 */

import React from 'react';
import {
  Pressable,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { radius, spacing } from '@/constants/spacing';
import { fontSizes, fontWeights } from '@/constants/typography';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  fullWidth = false,
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  const getContainerStyles = () => {
    switch (variant) {
      case 'secondary':
        return {
          backgroundColor: theme.surfaceElevated,
          borderWidth: 1,
          borderColor: theme.border,
        };
      case 'outline':
        return {
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderColor: theme.primary,
        };
      case 'ghost':
        return {
          backgroundColor: 'transparent',
          borderWidth: 0,
          borderColor: 'transparent',
        };
      case 'primary':
      default:
        return {
          backgroundColor: theme.primary,
          borderWidth: 0,
          borderColor: 'transparent',
        };
    }
  };

  const getTextColor = () => {
    if (disabled) return theme.textMuted;
    switch (variant) {
      case 'outline':
      case 'ghost':
        return theme.primary;
      case 'secondary':
        return theme.textPrimary;
      case 'primary':
      default:
        return theme.textInverse;
    }
  };

  const getSizeMetrics = () => {
    switch (size) {
      case 'sm':
        return {
          paddingVertical: moderateScale(spacing.xs + 2),
          paddingHorizontal: moderateScale(spacing.md),
          fontSize: fontSizes.bodySmall,
          borderRadius: radius.sm,
        };
      case 'lg':
        return {
          paddingVertical: moderateScale(spacing.base),
          paddingHorizontal: moderateScale(spacing.xl),
          fontSize: fontSizes.bodyLarge,
          borderRadius: radius.md,
        };
      case 'md':
      default:
        return {
          paddingVertical: moderateScale(spacing.md),
          paddingHorizontal: moderateScale(spacing.lg),
          fontSize: fontSizes.body,
          borderRadius: radius.md,
        };
    }
  };

  const sizeMetrics = getSizeMetrics();
  const containerStyle = getContainerStyles();
  const textColor = getTextColor();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        containerStyle,
        {
          paddingVertical: sizeMetrics.paddingVertical,
          paddingHorizontal: sizeMetrics.paddingHorizontal,
          borderRadius: sizeMetrics.borderRadius,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          width: fullWidth ? '100%' : 'auto',
        },
        style,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon && iconPosition === 'left' && <View style={styles.leftIcon}>{icon}</View>}
          <Text
            style={[
              styles.text,
              {
                color: textColor,
                fontSize: moderateScale(sizeMetrics.fontSize),
              },
              textStyle,
            ]}
          >
            {label}
          </Text>
          {icon && iconPosition === 'right' && <View style={styles.rightIcon}>{icon}</View>}
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontWeight: fontWeights.semibold,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
  rightIcon: {
    marginLeft: spacing.sm,
  },
});

export default Button;
