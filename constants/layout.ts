/**
 * CarbonQuest Design System - Layout & Breakpoint Tokens
 * Supports responsive design across phones, small phones, and tablets.
 */

import { Dimensions } from 'react-native';

const { width: windowWidth, height: windowHeight } = Dimensions.get('window');

export const breakpoints = {
  smallPhone: 360,
  phone: 400,
  largePhone: 480,
  tablet: 768,
} as const;

export const layout = {
  window: {
    width: windowWidth,
    height: windowHeight,
  },
  isSmallDevice: windowWidth < breakpoints.smallPhone,
  isTablet: windowWidth >= breakpoints.tablet,
  maxContentWidth: 720,
  gutter: 16,
};

export default layout;
