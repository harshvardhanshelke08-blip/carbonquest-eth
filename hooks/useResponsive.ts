/**
 * CarbonQuest Responsive Design Hook
 * Provides dynamic layout utilities, screen breakpoints, and scalable units
 * across compact phones, standard devices, and tablets.
 */

import { useWindowDimensions } from 'react-native';
import { breakpoints } from '@/constants/layout';

// Guideline sizes are based on standard mobile screen (e.g., iPhone 13/14: 390 x 844)
const GUIDELINE_BASE_WIDTH = 390;
const GUIDELINE_BASE_HEIGHT = 844;

export interface ResponsiveUtils {
  width: number;
  height: number;
  isSmallDevice: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  contentMaxWidth: number;
  scale: (size: number) => number;
  verticalScale: (size: number) => number;
  moderateScale: (size: number, factor?: number) => number;
}

export const useResponsive = (): ResponsiveUtils => {
  const { width, height } = useWindowDimensions();

  const isSmallDevice = width < breakpoints.smallPhone;
  const isTablet = width >= breakpoints.tablet;
  const isPhone = !isTablet;
  const isLandscape = width > height;

  /**
   * Horizontal scale helper
   */
  const scale = (size: number): number => {
    return Math.round((width / GUIDELINE_BASE_WIDTH) * size);
  };

  /**
   * Vertical scale helper
   */
  const verticalScale = (size: number): number => {
    return Math.round((height / GUIDELINE_BASE_HEIGHT) * size);
  };

  /**
   * Moderate scaling to prevent extreme distortion on large screens
   */
  const moderateScale = (size: number, factor: number = 0.5): number => {
    return Math.round(size + (scale(size) - size) * factor);
  };

  return {
    width,
    height,
    isSmallDevice,
    isPhone,
    isTablet,
    isLandscape,
    contentMaxWidth: isTablet ? 720 : width,
    scale,
    verticalScale,
    moderateScale,
  };
};

export default useResponsive;
