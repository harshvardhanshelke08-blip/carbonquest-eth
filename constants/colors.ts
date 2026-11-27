/**
 * CarbonQuest Design System - Color Palette
 * A professional, high-contrast, environmental color system
 * designed for sustainability and Ethereum Web3 aesthetics.
 */

export const palette = {
  // Brand Green Core
  primary50: '#ECFDF5',
  primary100: '#D1FAE5',
  primary200: '#A7F3D0',
  primary300: '#6EE7B7',
  primary400: '#34D399',
  primary500: '#10B981', // Main brand emerald
  primary600: '#059669',
  primary700: '#047857',
  primary800: '#065F46',
  primary900: '#064E3B',
  primary950: '#022C22',

  // Earth / Dark Surface Foundations
  slate950: '#070D0A', // Ultra deep forest black
  slate900: '#0C1813', // Screen background dark
  slate850: '#11221B', // Surface / Card dark
  slate800: '#182E25', // Surface elevated
  slate700: '#234235', // Border & divider dark
  slate600: '#335C4A', // Muted stroke
  slate500: '#52796F', // Neutral muted
  slate400: '#84A98C', // Secondary text dark
  slate300: '#CAD2C5', // Primary body dark
  slate200: '#E6ECE5',
  slate100: '#F1F6F0',
  slate50: '#F8FAF8',

  // Light Mode Surfaces
  lightBg: '#F4F9F5',
  lightSurface: '#FFFFFF',
  lightSurfaceElevated: '#EBF4EE',
  lightBorder: '#D2E3D8',
  lightTextPrimary: '#0F241A',
  lightTextSecondary: '#4A6B5B',
  lightTextMuted: '#7A998B',

  // Semantic Feedback
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#0EA5E9',

  // Ethereum Accent
  ethPurple: '#627EEA',
  ethPurpleSoft: '#384577',
};

export const darkTheme = {
  background: palette.slate900,
  surface: palette.slate850,
  surfaceElevated: palette.slate800,
  border: palette.slate700,
  borderLight: palette.slate600,

  textPrimary: '#FFFFFF',
  textSecondary: palette.slate400,
  textMuted: palette.slate500,
  textInverse: palette.slate950,

  primary: palette.primary500,
  primaryLight: palette.primary400,
  primaryDark: palette.primary700,
  primaryGlow: 'rgba(16, 185, 129, 0.15)',

  card: palette.slate850,
  cardBorder: palette.slate700,

  tabBar: palette.slate950,
  tabBarBorder: palette.slate800,
  tabActive: palette.primary400,
  tabInactive: palette.slate500,

  status: {
    success: palette.success,
    warning: palette.warning,
    error: palette.error,
    info: palette.info,
  },
};

export const lightTheme = {
  background: palette.lightBg,
  surface: palette.lightSurface,
  surfaceElevated: palette.lightSurfaceElevated,
  border: palette.lightBorder,
  borderLight: '#E2ECE5',

  textPrimary: palette.lightTextPrimary,
  textSecondary: palette.lightTextSecondary,
  textMuted: palette.lightTextMuted,
  textInverse: '#FFFFFF',

  primary: palette.primary600,
  primaryLight: palette.primary500,
  primaryDark: palette.primary800,
  primaryGlow: 'rgba(5, 150, 105, 0.12)',

  card: palette.lightSurface,
  cardBorder: palette.lightBorder,

  tabBar: '#FFFFFF',
  tabBarBorder: palette.lightBorder,
  tabActive: palette.primary600,
  tabInactive: palette.lightTextMuted,

  status: {
    success: palette.success,
    warning: palette.warning,
    error: palette.error,
    info: palette.info,
  },
};

export type ThemeColors = typeof darkTheme;

export const Colors = {
  palette,
  dark: darkTheme,
  light: lightTheme,
};

export default Colors;
