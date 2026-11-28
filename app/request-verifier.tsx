/**
 * CarbonQuest Request Verifier Access Screen
 * Allows regular users to apply for environmental auditor (verifier) status.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { useResponsive } from '@/hooks/useResponsive';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Heading, Text, Caption } from '@/components/common/Typography';
import {
  createVerifierRequestApi,
  fetchMyVerifierRequestApi,
  VerifierRequestDto,
} from '@/services/api';
import { spacing, radius, iconSizes } from '@/constants/spacing';

export default function RequestVerifierScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { user, token } = useAuth();

  // Existing request state
  const [existingRequest, setExistingRequest] = useState<VerifierRequestDto | null>(null);
  const [isLoadingRequest, setIsLoadingRequest] = useState<boolean>(true);

  // Form state
  const [reason, setReason] = useState<string>('');
  const [walletAddress, setWalletAddress] = useState<string>(
    user?.walletAddress ?? ''
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  // Load any existing request on mount
  useEffect(() => {
    if (!token) {
      setIsLoadingRequest(false);
      return;
    }
    fetchMyVerifierRequestApi(token)
      .then((req) => {
        setExistingRequest(req);
      })
      .catch(() => {})
      .finally(() => setIsLoadingRequest(false));
  }, [token]);

  const hasPending = existingRequest?.status === 'PENDING';
  const hasApproved = existingRequest?.status === 'APPROVED';
  const hasRejected = existingRequest?.status === 'REJECTED';
  const formDisabled = hasPending || isSubmitting;

  const handleSubmit = async () => {
    if (!token) {
      Alert.alert('Sign In Required', 'Please sign in to submit a verifier request.');
      return;
    }
    if (!reason.trim() || reason.trim().length < 10) {
      Alert.alert(
        'Reason Required',
        'Please explain your qualifications in at least 10 characters.'
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const newReq = await createVerifierRequestApi(
        {
          reason: reason.trim(),
          walletAddress: walletAddress.trim() || null,
        },
        token
      );
      setExistingRequest(newReq);
      setSubmitted(true);
    } catch (err: any) {
      Alert.alert('Submission Error', err.message || 'Could not submit request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      {/* Navigation Header */}
      <View style={styles.topHeaderRow}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.backButton,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Ionicons
            name="arrow-back"
            size={moderateScale(iconSizes.sm)}
            color={theme.textPrimary}
          />
        </Pressable>

        <View style={styles.headerTitleGroup}>
          <Heading level={2} style={styles.screenTitle}>
            Request Verifier Access
          </Heading>
          <Caption>Environmental Auditor Application</Caption>
        </View>

        <Ionicons
          name="shield-outline"
          size={moderateScale(24)}
          color={theme.primary}
        />
      </View>

      {isLoadingRequest ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Caption style={{ marginTop: spacing.sm }}>Loading your request status...</Caption>
        </View>
      ) : (
        <>
          {/* Status Cards */}
          {hasPending && (
            <Card style={[styles.statusCard, { borderColor: theme.status.warning, borderWidth: 1 }]}>
              <View style={styles.statusRow}>
                <Ionicons
                  name="time-outline"
                  size={moderateScale(22)}
                  color={theme.status.warning}
                />
                <View style={styles.statusTextGroup}>
                  <View style={styles.statusTitleRow}>
                    <Text bold style={{ color: theme.status.warning }}>
                      Your Verifier Request is Pending
                    </Text>
                    <Badge label="PENDING" variant="warning" />
                  </View>
                  <Caption style={{ marginTop: 4 }}>
                    Your application is currently under review by the administrator. You will be
                    notified of the decision.
                  </Caption>
                  {existingRequest?.createdAt && (
                    <Caption style={{ marginTop: 2, color: theme.textMuted }}>
                      Submitted on {new Date(existingRequest.createdAt).toLocaleDateString()}
                    </Caption>
                  )}
                </View>
              </View>
            </Card>
          )}

          {hasApproved && (
            <Card style={[styles.statusCard, { borderColor: theme.primary, borderWidth: 1 }]}>
              <View style={styles.statusRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={moderateScale(22)}
                  color={theme.primary}
                />
                <View style={styles.statusTextGroup}>
                  <View style={styles.statusTitleRow}>
                    <Text bold style={{ color: theme.primary }}>
                      Verifier Access Approved
                    </Text>
                    <Badge label="APPROVED" variant="success" />
                  </View>
                  <Caption style={{ marginTop: 4 }}>
                    Congratulations! Your verifier access has been approved.
                  </Caption>
                </View>
              </View>
            </Card>
          )}

          {hasRejected && (
            <Card style={[styles.statusCard, { borderColor: theme.status.error, borderWidth: 1 }]}>
              <View style={styles.statusRow}>
                <Ionicons
                  name="close-circle"
                  size={moderateScale(22)}
                  color={theme.status.error}
                />
                <View style={styles.statusTextGroup}>
                  <View style={styles.statusTitleRow}>
                    <Text bold style={{ color: theme.status.error }}>
                      Request Rejected
                    </Text>
                    <Badge label="REJECTED" variant="error" />
                  </View>
                  {existingRequest?.rejectionReason ? (
                    <Caption style={{ marginTop: 4 }}>
                      Reason: {existingRequest.rejectionReason}
                    </Caption>
                  ) : (
                    <Caption style={{ marginTop: 4 }}>
                      Your application was not approved at this time.
                    </Caption>
                  )}
                </View>
              </View>
            </Card>
          )}

          {/* Success Banner */}
          {submitted && (
            <Card variant="accent" style={styles.successCard}>
              <Ionicons
                name="checkmark-circle"
                size={moderateScale(40)}
                color={theme.primary}
                style={{ alignSelf: 'center', marginBottom: spacing.sm }}
              />
              <Text bold align="center" style={{ color: theme.primary }}>
                Request Submitted!
              </Text>
              <Caption align="center" style={{ marginTop: 4 }}>
                The admin will review your application. You will be notified of the decision.
              </Caption>
            </Card>
          )}

          {/* Application Form */}
          {!submitted && (
            <Card style={styles.card}>
              <Heading level={3} style={{ marginBottom: spacing.xs }}>
                Auditor Application Form
              </Heading>
              <Caption style={{ marginBottom: spacing.md }}>
                Authorized verifiers review community environmental activities and anchor
                cryptographically verified proofs to Ethereum Sepolia.
              </Caption>

              {/* Reason Field */}
              <View style={styles.fieldGroup}>
                <Text bold style={styles.fieldLabel}>
                  Why do you want to become a verifier?{' '}
                  <Text style={{ color: theme.status.error }}>*</Text>
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                      opacity: formDisabled ? 0.6 : 1,
                    },
                  ]}
                  placeholder="e.g. Certified environmental auditor with ISO 14064 GHG verification experience. I have 5 years of field auditing..."
                  placeholderTextColor={theme.textMuted}
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  maxLength={600}
                  editable={!formDisabled}
                />
                <Caption style={{ marginTop: 4 }}>
                  Minimum 10 characters. Describe your qualifications and audit intent.
                </Caption>
              </View>

              {/* Wallet Address Field */}
              <View style={styles.fieldGroup}>
                <Text bold style={styles.fieldLabel}>
                  Your Ethereum Wallet Address (optional)
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                      opacity: formDisabled ? 0.6 : 1,
                      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
                    },
                  ]}
                  placeholder="0x..."
                  placeholderTextColor={theme.textMuted}
                  value={walletAddress}
                  onChangeText={setWalletAddress}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!formDisabled}
                />
                <Caption style={{ marginTop: 4 }}>
                  Used to link your MetaMask wallet to your verifier account.
                </Caption>
              </View>

              {hasPending && (
                <Caption
                  style={{
                    color: theme.status.warning,
                    marginBottom: spacing.sm,
                    textAlign: 'center',
                  }}
                >
                  You already have a pending application. Please wait for the administrator's
                  decision before submitting a new one.
                </Caption>
              )}

              <Button
                label={
                  hasPending
                    ? 'Application Under Review'
                    : isSubmitting
                    ? 'Submitting...'
                    : 'Submit Verifier Application'
                }
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
                disabled={formDisabled}
                onPress={handleSubmit}
                icon={
                  !isSubmitting && !hasPending ? (
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={moderateScale(18)}
                      color={theme.textInverse}
                    />
                  ) : undefined
                }
                style={styles.submitButton}
              />

              <Button
                label="Cancel"
                variant="ghost"
                size="md"
                fullWidth
                disabled={isSubmitting}
                onPress={() => router.back()}
              />
            </Card>
          )}

          {submitted && (
            <Button
              label="Return to Profile"
              variant="primary"
              size="md"
              fullWidth
              onPress={() => router.back()}
              style={{ marginTop: spacing.md }}
            />
          )}
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    marginBottom: spacing.base,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleGroup: {
    flex: 1,
    marginLeft: spacing.sm,
    marginRight: spacing.sm,
  },
  screenTitle: {
    marginVertical: 0,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  statusCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  statusTextGroup: {
    flex: 1,
  },
  statusTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  successCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  card: {
    marginBottom: spacing.md,
  },
  fieldGroup: {
    marginBottom: spacing.base,
  },
  fieldLabel: {
    fontSize: 13,
    marginBottom: spacing.xs,
  },
  textArea: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
    minHeight: 110,
  },
  textInput: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 13,
  },
  submitButton: {
    marginBottom: spacing.sm,
  },
});
