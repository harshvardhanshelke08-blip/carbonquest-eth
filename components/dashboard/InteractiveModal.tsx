/**
 * CarbonQuest InteractiveModal Component
 * Reusable modal for interactive dashboard actions:
 * - Activity submission demo
 * - Achievements showcase
 * - Campaigns explorer
 * - Activity detail inspection
 * - Notifications drawer
 */

import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Heading, Subheading, Text, Caption } from '@/components/common/Typography';
import { Badge } from '@/components/common/Badge';
import { spacing, radius, iconSizes } from '@/constants/spacing';

export interface InteractiveModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  iconName?: React.ComponentProps<typeof Ionicons>['name'];
  children: React.ReactNode;
  primaryButtonLabel?: string;
  onPrimaryButtonPress?: () => void;
}

export const InteractiveModal: React.FC<InteractiveModalProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  iconName = 'leaf',
  children,
  primaryButtonLabel,
  onPrimaryButtonPress,
}) => {
  const { theme } = useTheme();
  const { isTablet, contentMaxWidth, moderateScale } = useResponsive();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.modalContainer,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              maxWidth: isTablet ? 540 : '92%',
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View
                style={[
                  styles.iconWrapper,
                  { backgroundColor: 'rgba(16, 185, 129, 0.15)' },
                ]}
              >
                <Ionicons
                  name={iconName}
                  size={moderateScale(20)}
                  color={theme.primary}
                />
              </View>
              <View style={styles.titleTextCol}>
                <Heading level={3} style={styles.title}>
                  {title}
                </Heading>
                {subtitle && <Caption>{subtitle}</Caption>}
              </View>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              style={({ pressed }) => [
                styles.closeButton,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons
                name="close"
                size={moderateScale(iconSizes.sm)}
                color={theme.textPrimary}
              />
            </Pressable>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

          {/* Body Content */}
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.footer}>
            <Button
              label="Close"
              variant="secondary"
              size="md"
              onPress={onClose}
              style={styles.closeActionBtn}
            />
            {primaryButtonLabel && onPrimaryButtonPress && (
              <Button
                label={primaryButtonLabel}
                variant="primary"
                size="md"
                onPress={onPrimaryButtonPress}
                style={styles.primaryActionBtn}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContainer: {
    width: '100%',
    maxHeight: '82%',
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.base,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: spacing.sm,
  },
  iconWrapper: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  titleTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    marginVertical: 0,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  scrollBody: {
    maxHeight: 380,
  },
  scrollContent: {
    padding: spacing.base,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: spacing.base,
    gap: spacing.sm,
  },
  closeActionBtn: {
    minWidth: 90,
  },
  primaryActionBtn: {
    minWidth: 130,
  },
});

export default InteractiveModal;
