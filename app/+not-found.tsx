/**
 * CarbonQuest 404 / Route Not Found Screen
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Link, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { ScreenContainer, Card, Heading, Text } from '@/components';
import { spacing, radius } from '@/constants/spacing';

export default function NotFoundScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();

  return (
    <>
      <Stack.Screen options={{ title: 'Page Not Found' }} />
      <ScreenContainer>
        <Card style={styles.card}>
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: 'rgba(239, 68, 68, 0.15)' },
            ]}
          >
            <Ionicons
              name="alert-circle-outline"
              size={moderateScale(40)}
              color={theme.status.error}
            />
          </View>

          <Heading level={2} align="center" style={styles.title}>
            Screen Doesn't Exist
          </Heading>

          <Text variant="secondary" align="center" style={styles.description}>
            The screen you are looking for has not been created or the URL path is invalid.
          </Text>

          <Link href="/" style={[styles.link, { color: theme.primary }]}>
            Return to Overview Screen
          </Link>
        </Card>
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xl,
  },
  iconWrapper: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.base,
  },
  title: {
    marginBottom: spacing.sm,
  },
  description: {
    marginBottom: spacing.lg,
  },
  link: {
    fontWeight: '600',
    fontSize: 16,
    textDecorationLine: 'underline',
  },
});
