/**
 * CarbonQuest DashboardHeader Component
 * Displays brand identity, personalized greeting, notification indicator,
 * quick profile access, and theme toggle.
 */

import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useWallet } from '@/hooks/useWallet';
import { Heading, Caption, Text } from '@/components/common/Typography';
import { Badge } from '@/components/common/Badge';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardUserData } from '@/types/dashboard';

export interface DashboardHeaderProps {
  user: DashboardUserData;
  onPressNotifications?: () => void;
  onPressProfile?: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  user,
  onPressNotifications,
  onPressProfile,
}) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { walletAddress, openConnectModal } = useWallet();

  const handleProfilePress = () => {
    if (onPressProfile) {
      onPressProfile();
    } else {
      router.push('/profile');
    }
  };

  return (
    <View style={styles.container}>
      {/* Brand & Greeting Section */}
      <View style={styles.leftCol}>
        <View style={styles.brandRow}>
          <View
            style={[
              styles.logoBadge,
              { backgroundColor: theme.primaryGlow, borderColor: theme.border },
            ]}
          >
            <Ionicons name="leaf" size={moderateScale(16)} color={theme.primary} />
          </View>
          <Text bold style={[styles.brandText, { color: theme.primary }]}>
            CarbonQuest
          </Text>
          <Badge label={user.tierLabel} variant="success" style={styles.tierBadge} />
        </View>

        <Heading level={2} style={styles.greetingTitle}>
          Hello, {user.displayName}
        </Heading>
        <Caption style={styles.greetingSubtitle}>{user.tagline}</Caption>
      </View>

      {/* Action Icons Section */}
      <View style={styles.rightActions}>
        {/* Web3 Wallet Quick Access */}
        <Pressable
          onPress={openConnectModal}
          accessibilityRole="button"
          accessibilityLabel="Open Web3 Wallet"
          style={({ pressed }) => [
            styles.actionButton,
            {
              backgroundColor: walletAddress ? 'rgba(74, 222, 128, 0.15)' : theme.surfaceElevated,
              borderColor: walletAddress ? theme.status.success : theme.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons
            name={walletAddress ? 'shield-checkmark' : 'wallet-outline'}
            size={moderateScale(iconSizes.sm)}
            color={walletAddress ? theme.status.success : '#F6851B'}
          />
        </Pressable>

        {/* Theme Switcher */}
        <Pressable
          onPress={toggleTheme}
          accessibilityRole="button"
          accessibilityLabel="Toggle light and dark theme"
          style={({ pressed }) => [
            styles.actionButton,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={moderateScale(iconSizes.sm)}
            color={isDark ? theme.status.warning : theme.primary}
          />
        </Pressable>

        {/* Notifications Icon with Badge */}
        <Pressable
          onPress={onPressNotifications}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          style={({ pressed }) => [
            styles.actionButton,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons
            name="notifications-outline"
            size={moderateScale(iconSizes.sm)}
            color={theme.textPrimary}
          />
          {user.unreadNotificationsCount > 0 && (
            <View
              style={[
                styles.notifBadge,
                { backgroundColor: theme.primary, borderColor: theme.surface },
              ]}
            >
              <Text
                style={[
                  styles.notifBadgeText,
                  { color: theme.textInverse },
                ]}
              >
                {user.unreadNotificationsCount}
              </Text>
            </View>
          )}
        </Pressable>

        {/* User Profile Avatar Button */}
        <Pressable
          onPress={handleProfilePress}
          accessibilityRole="button"
          accessibilityLabel="Go to profile"
          style={({ pressed }) => [
            styles.avatarButton,
            {
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              borderColor: theme.primary,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons
            name="person"
            size={moderateScale(iconSizes.sm)}
            color={theme.primary}
          />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.md,
    marginBottom: spacing.base,
  },
  leftCol: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
    flexWrap: 'wrap',
  },
  logoBadge: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  brandText: {
    fontSize: 14,
    letterSpacing: 0.5,
    marginRight: spacing.sm,
  },
  tierBadge: {
    marginVertical: 2,
  },
  greetingTitle: {
    letterSpacing: -0.3,
  },
  greetingSubtitle: {
    marginTop: 2,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: 2,
  },
  actionButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  notifBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    lineHeight: 11,
  },
});

export default DashboardHeader;
