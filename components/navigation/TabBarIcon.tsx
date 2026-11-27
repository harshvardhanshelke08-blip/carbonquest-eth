/**
 * CarbonQuest TabBarIcon Component
 * Uses Ionicons with theme color adaptation for tab bar routes.
 */

import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { iconSizes } from '@/constants/spacing';

export interface TabBarIconProps {
  name: React.ComponentProps<typeof Ionicons>['name'];
  color?: string | null | unknown;
  size?: number;
  focused?: boolean;
}

export const TabBarIcon: React.FC<TabBarIconProps> = ({
  name,
  color,
  size = iconSizes.md,
}) => {
  return (
    <Ionicons
      name={name}
      size={size}
      color={typeof color === 'string' ? color : undefined}
      style={{ marginBottom: -2 }}
    />
  );
};

export default TabBarIcon;
