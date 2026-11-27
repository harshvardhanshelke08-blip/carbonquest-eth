/**
 * CarbonQuest User Registration Screen
 * Milestone 10 - Account Registration & Onboarding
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

export default function RegisterScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { register } = useAuth();

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const handleRegister = async () => {
    if (!name.trim()) {
      Alert.alert('Required Field', 'Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Passwords do not match. Please re-enter.');
      return;
    }

    try {
      setIsLoading(true);
      const user = await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        walletAddress: walletAddress.trim() || null,
      });

      Alert.alert(
        'Account Registered',
        `Welcome to CarbonQuest, ${user.name}! Your account has been registered successfully.`,
        [{ text: 'Get Started', onPress: () => router.replace('/(tabs)') }]
      );
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Could not create account.');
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
            <Ionicons name="arrow-back" size={moderateScale(18)} color={theme.textPrimary} />
          </Pressable>
          <Badge label="Join CarbonQuest" variant="success" />
        </View>

        {/* Brand Banner */}
        <View style={styles.brandContainer}>
          <View
            style={[
              styles.brandIconCircle,
              { backgroundColor: 'rgba(16, 185, 129, 0.15)' },
            ]}
          >
            <Ionicons name="person-add" size={moderateScale(28)} color={theme.primary} />
          </View>
          <Heading level={1} align="center" style={styles.brandTitle}>
            Create an Account
          </Heading>
          <Caption align="center" style={styles.brandSubtitle}>
            Join the decentralized community verifying verifiable green actions
          </Caption>
        </View>

        {/* Form Card */}
        <Card style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Full Name *</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="e.g. Jordan Hayes"
              placeholderTextColor={theme.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Email Address *</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="e.g. jordan.hayes@carbonquest.eco"
              placeholderTextColor={theme.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Password (Min 6 chars) *</Caption>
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
                placeholder="Choose a secure password"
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

          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Confirm Password *</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="Re-enter your password"
              placeholderTextColor={theme.textMuted}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Caption style={{ marginBottom: 4 }}>Ethereum Wallet Address (Optional)</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="0x... (can connect via MetaMask later)"
              placeholderTextColor={theme.textMuted}
              value={walletAddress}
              onChangeText={setWalletAddress}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={{ marginTop: spacing.md }}>
            <Button
              label={isLoading ? 'Creating Account...' : 'Complete Registration'}
              variant="primary"
              size="lg"
              fullWidth
              loading={isLoading}
              disabled={isLoading}
              onPress={handleRegister}
            />
          </View>

          <View style={styles.loginRow}>
            <Caption>Already registered? </Caption>
            <Pressable onPress={() => router.push('/login')}>
              <Text bold style={{ color: theme.primary, fontSize: 13 }}>
                Sign In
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
    width: 60,
    height: 60,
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
    marginBottom: spacing.xl,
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
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.base,
  },
});
