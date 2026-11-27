/**
 * CarbonQuest ScreenContainer Component
 * Responsive, safe-area-aware wrapper that standardizes screen padding,
 * status bar presentation, and tablet max-width layout constraints.
 */

import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  ViewStyle,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { spacing } from '@/constants/spacing';

export interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
  withBottomInset?: boolean;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  scrollable = true,
  style,
  contentContainerStyle,
  withBottomInset = true,
}) => {
  const { theme, isDark } = useTheme();
  const { isTablet, contentMaxWidth, moderateScale } = useResponsive();
  const insets = useSafeAreaInsets();

  const containerPaddingHorizontal = moderateScale(spacing.base);

  const innerContent = (
    <View
      style={[
        styles.maxWidthWrapper,
        isTablet && { maxWidth: contentMaxWidth, alignSelf: 'center', width: '100%' },
        style,
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[
        styles.safeArea,
        { backgroundColor: theme.background },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scrollable ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingHorizontal: containerPaddingHorizontal,
                paddingBottom: withBottomInset ? insets.bottom + spacing.xl : spacing.lg,
              },
              contentContainerStyle,
            ]}
            showsVerticalScrollIndicator={false}
          >
            {innerContent}
          </ScrollView>
        ) : (
          <View
            style={[
              styles.flex,
              {
                paddingHorizontal: containerPaddingHorizontal,
                paddingBottom: withBottomInset ? insets.bottom : 0,
              },
            ]}
          >
            {innerContent}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  maxWidthWrapper: {
    flex: 1,
    width: '100%',
  },
});

export default ScreenContainer;
