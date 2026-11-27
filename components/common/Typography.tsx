/**
 * CarbonQuest Typography Components
 * Theme-aware, scalable text primitives.
 */

import React from 'react';
import { Text as RNText, TextProps as RNTextProps, StyleSheet } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { fontSizes, lineHeights, fontWeights } from '@/constants/typography';

type TextVariant = 'primary' | 'secondary' | 'muted' | 'accent' | 'inverse' | 'error' | 'success';

export interface BaseTypographyProps extends RNTextProps {
  variant?: TextVariant;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
}

export const Text: React.FC<BaseTypographyProps> = ({
  children,
  style,
  variant = 'primary',
  align = 'left',
  bold = false,
  ...props
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  const getColor = () => {
    switch (variant) {
      case 'secondary':
        return theme.textSecondary;
      case 'muted':
        return theme.textMuted;
      case 'accent':
        return theme.primary;
      case 'inverse':
        return theme.textInverse;
      case 'error':
        return theme.status.error;
      case 'success':
        return theme.status.success;
      case 'primary':
      default:
        return theme.textPrimary;
    }
  };

  return (
    <RNText
      style={[
        styles.body,
        {
          color: getColor(),
          textAlign: align,
          fontSize: moderateScale(fontSizes.body),
          lineHeight: moderateScale(lineHeights.body),
          fontWeight: bold ? fontWeights.bold : fontWeights.regular,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </RNText>
  );
};

export const Heading: React.FC<BaseTypographyProps & { level?: 1 | 2 | 3 }> = ({
  children,
  style,
  variant = 'primary',
  align = 'left',
  level = 1,
  ...props
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  const size = level === 1 ? fontSizes.headline : level === 2 ? fontSizes.title : fontSizes.subheading;
  const lineHeight = level === 1 ? lineHeights.headline : level === 2 ? lineHeights.title : lineHeights.subheading;

  return (
    <RNText
      style={[
        styles.heading,
        {
          color: variant === 'accent' ? theme.primary : theme.textPrimary,
          textAlign: align,
          fontSize: moderateScale(size),
          lineHeight: moderateScale(lineHeight),
        },
        style,
      ]}
      {...props}
    >
      {children}
    </RNText>
  );
};

export const Subheading: React.FC<BaseTypographyProps> = ({
  children,
  style,
  variant = 'secondary',
  align = 'left',
  ...props
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  return (
    <RNText
      style={[
        styles.subheading,
        {
          color: variant === 'secondary' ? theme.textSecondary : theme.textPrimary,
          textAlign: align,
          fontSize: moderateScale(fontSizes.subheading),
          lineHeight: moderateScale(lineHeights.subheading),
        },
        style,
      ]}
      {...props}
    >
      {children}
    </RNText>
  );
};

export const Caption: React.FC<BaseTypographyProps> = ({
  children,
  style,
  variant = 'muted',
  align = 'left',
  ...props
}) => {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  const color = variant === 'accent' ? theme.primary : variant === 'secondary' ? theme.textSecondary : theme.textMuted;

  return (
    <RNText
      style={[
        styles.caption,
        {
          color,
          textAlign: align,
          fontSize: moderateScale(fontSizes.caption),
          lineHeight: moderateScale(lineHeights.caption),
        },
        style,
      ]}
      {...props}
    >
      {children}
    </RNText>
  );
};

const styles = StyleSheet.create({
  body: {
    letterSpacing: 0.1,
  },
  heading: {
    fontWeight: fontWeights.bold,
    letterSpacing: -0.5,
  },
  subheading: {
    fontWeight: fontWeights.semibold,
    letterSpacing: -0.2,
  },
  caption: {
    fontWeight: fontWeights.medium,
    letterSpacing: 0.2,
  },
});
