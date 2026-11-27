/**
 * CarbonQuest Design System - Typography Tokens
 * Standard responsive typography scale and font weights.
 */

import { TextStyle } from 'react-native';

export const fontSizes = {
  caption: 11,
  bodySmall: 13,
  body: 15,
  bodyLarge: 17,
  subheading: 19,
  title: 22,
  headline: 28,
  display: 34,
} as const;

export const lineHeights = {
  caption: 16,
  bodySmall: 18,
  body: 22,
  bodyLarge: 24,
  subheading: 26,
  title: 30,
  headline: 36,
  display: 42,
} as const;

export const fontWeights: { [key: string]: TextStyle['fontWeight'] } = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
};

export const typography = {
  display: {
    fontSize: fontSizes.display,
    lineHeight: lineHeights.display,
    fontWeight: fontWeights.bold,
  },
  headline: {
    fontSize: fontSizes.headline,
    lineHeight: lineHeights.headline,
    fontWeight: fontWeights.bold,
  },
  title: {
    fontSize: fontSizes.title,
    lineHeight: lineHeights.title,
    fontWeight: fontWeights.semibold,
  },
  subheading: {
    fontSize: fontSizes.subheading,
    lineHeight: lineHeights.subheading,
    fontWeight: fontWeights.medium,
  },
  bodyLarge: {
    fontSize: fontSizes.bodyLarge,
    lineHeight: lineHeights.bodyLarge,
    fontWeight: fontWeights.regular,
  },
  body: {
    fontSize: fontSizes.body,
    lineHeight: lineHeights.body,
    fontWeight: fontWeights.regular,
  },
  bodySmall: {
    fontSize: fontSizes.bodySmall,
    lineHeight: lineHeights.bodySmall,
    fontWeight: fontWeights.regular,
  },
  caption: {
    fontSize: fontSizes.caption,
    lineHeight: lineHeights.caption,
    fontWeight: fontWeights.medium,
  },
};

export default typography;
