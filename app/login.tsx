/**
 * CarbonQuest User Sign In Screen
 * Milestone 10 - Secure Email/Password Authentication & Demo Accounts
 */

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useAuth } from '@/hooks/useAuth';
import {
  ScreenContainer,
  Card,
  Badge,
  Heading,
  Text,
  Caption,
  Button,
} from '@/components';
import { spacing, radius, iconSizes } from '@/constants/spacing';

export default function LoginScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required Fields', 'Please enter your email and password.');
      return;
    }

    try {
      setIsLoading(true);
      const user = await login(email.trim().toLowerCase(), password);
      Alert.alert(
        'Sign In Successful',
        `Welcome back, ${user.name}! Signed in as ${user.role}.`,
        [{ text: 'Continue', onPress: () => router.replace('/(tabs)') }]
      );
    } catch (err: any) {
      Alert.alert('Authentication Failed', err.message || 'Invalid email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Navigation Bar */}
        <View style={styles.topNavRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={({ pressed }) => [
              styles.backButton,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Ionicons name="close" size={moderateScale(18)} color={theme.textPrimary} />
          </Pressable>
          <Badge label="CarbonQuest Identity" variant="success" />
        </View>

        {/* Brand Banner */}
        <View style={styles.brandContainer}>
          <View
            style={[
              styles.brandIconCircle,
              { backgroundColor: 'rgba(16, 185, 129, 0.15)' },
            ]}
          >
            <Ionicons name="leaf" size={moderateScale(32)} color={theme.primary} />
          </View>
          <Heading level={1} align="center" style={styles.brandTitle}>
            Sign In to CarbonQuest
          </Heading>
          <Caption align="center" style={styles.brandSubtitle}>
            Verifiable proof of personal and community environmental action
          </Caption>
        </View>

        {/* Credentials Form */}
        <Card style={styles.formCard}>
          <Heading level={3} style={{ marginBottom: spacing.md }}>
            Account Credentials
          </Heading>

          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Email Address</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="e.g. alex.rivers@carbonquest.eco"
              placeholderTextColor={theme.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Password</Caption>
            <View style={styles.passwordRow}>
              <TextInput
                style={[
                  styles.passwordInput,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
                placeholder="Enter account password"
                placeholderTextColor={theme.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <Pressable
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={moderateScale(18)}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <View style={{ marginTop: spacing.md }}>
            <Button
              label={isLoading ? 'Signing In...' : 'Sign In'}
              variant="primary"
              size="lg"
              fullWidth
              loading={isLoading}
              disabled={isLoading}
              onPress={handleSignIn}
            />
          </View>

          <View style={styles.registerRow}>
            <Caption>Don't have an account yet? </Caption>
            <Pressable onPress={() => router.push('/register')}>
              <Text bold style={{ color: theme.primary, fontSize: 13 }}>
                Register Here
              </Text>
            </Pressable>
          </View>
        </Card>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  brandIconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  brandTitle: {
    fontSize: 22,
    marginBottom: 4,
  },
  brandSubtitle: {
    maxWidth: 320,
    fontSize: 12,
  },
  formCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  textInput: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 14,
  },
  passwordRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingRight: 44,
    fontSize: 14,
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    height: 44,
    justifyContent: 'center',
  },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.base,
  },
});
