/**
 * CarbonQuest Profile & Settings Screen
 * Milestone 6 & 10 - Role-Based Access Control & MetaMask Web3 Wallet Integration
 */

import React, { useState } from 'react';
import { View, StyleSheet, Alert, ActivityIndicator, Platform, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useAuth } from '@/hooks/useAuth';
import { useWallet } from '@/hooks/useWallet';
import { useActivities } from '@/hooks/useActivities';
import {
  getApiBaseUrl,
  setRuntimeApiUrl,
  checkBackendHealth,
  submitVerifierRequestApi,
  fetchMyVerifierRequestsApi,
  acceptVerifierInvitationApi,
  VerifierRequestDto,
} from '@/services/api';
import {
  ScreenContainer,
  Header,
  Card,
  Badge,
  Heading,
  Text,
  Caption,
  Button,
  InteractiveModal,
} from '@/components';
import { spacing, radius } from '@/constants/spacing';

export default function ProfileScreen() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { user, isVerifier, isAdmin, token, loginAsDemoUser, loginAsDemoVerifier, loginAsDemoAdmin, logout } = useAuth();
  const {
    walletAddress,
    chainId,
    isSepolia,
    status,
    errorMessage,
    isVerifiedOnBackend,
    connectWallet,
    connectDemoWallet,
    disconnectWallet,
    switchNetworkToSepolia,
    clearError,
  } = useWallet();

  const { backendConnected, activeApiUrl, refreshActivities } = useActivities();
  const [switching, setSwitching] = useState<boolean>(false);

  // Verifier Request & Invitation State (Requirements 3 & 4)
  const [myRequests, setMyRequests] = useState<VerifierRequestDto[]>([]);
  const [requestModalVisible, setRequestModalVisible] = useState<boolean>(false);
  const [requestReason, setRequestReason] = useState<string>('');
  const [invitationTokenInput, setInvitationTokenInput] = useState<string>('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState<boolean>(false);
  const [isAcceptingToken, setIsAcceptingToken] = useState<boolean>(false);

  React.useEffect(() => {
    if (token && !isVerifier && !isAdmin) {
      fetchMyVerifierRequestsApi(token)
        .then(setMyRequests)
        .catch(() => {});
    }
  }, [token, isVerifier, isAdmin]);

  const handleSubmitRequest = async () => {
    if (!token) {
      Alert.alert('Sign In Required', 'Please sign in to submit a verifier request.');
      return;
    }
    if (!requestReason.trim() || requestReason.trim().length < 10) {
      Alert.alert('Reason Required', 'Please provide a detailed explanation of at least 10 characters.');
      return;
    }

    try {
      setIsSubmittingRequest(true);
      const newReq = await submitVerifierRequestApi(
        { reason: requestReason.trim(), walletAddress: walletAddress || undefined },
        token
      );
      Alert.alert(
        'Request Submitted',
        'Your application to become a verifier has been submitted for administrator review.'
      );
      setMyRequests((prev) => [newReq, ...prev]);
      setRequestModalVisible(false);
      setRequestReason('');
    } catch (err: any) {
      Alert.alert('Submission Error', err.message || 'Could not submit request.');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleAcceptInvitation = async () => {
    if (!token) {
      Alert.alert('Sign In Required', 'Please sign in to accept an invitation.');
      return;
    }
    if (!invitationTokenInput.trim()) {
      Alert.alert('Token Required', 'Please enter your invitation token.');
      return;
    }

    try {
      setIsAcceptingToken(true);
      await acceptVerifierInvitationApi(invitationTokenInput.trim(), token);
      Alert.alert(
        'Invitation Accepted!',
        'Congratulations! Your account has been promoted to VERIFIER. Please sign in again or proceed to activate your auditor portal.',
        [{ text: 'Continue', onPress: () => router.replace('/verifier-portal') }]
      );
      setInvitationTokenInput('');
    } catch (err: any) {
      Alert.alert('Acceptance Error', err.message || 'Could not accept invitation.');
    } finally {
      setIsAcceptingToken(false);
    }
  };

  const handleSwitchToAdmin = async () => {
    try {
      setSwitching(true);
      await loginAsDemoAdmin();
      Alert.alert(
        'Switched to Administrator Account',
        'Signed in as Registry Administrator (admin@carbonquest.eco) with ADMIN permissions.'
      );
    } catch (err: any) {
      Alert.alert('Login Error', err.message || 'Could not log in as administrator.');
    } finally {
      setSwitching(false);
    }
  };

  const handleSwitchToVerifier = async () => {
    try {
      setSwitching(true);
      await loginAsDemoVerifier();
      Alert.alert(
        'Switched to Verifier Account',
        'Signed in as Green Registry Auditor (auditor@carbonquest.eco) with VERIFIER permissions.'
      );
    } catch (err: any) {
      Alert.alert('Login Error', err.message || 'Could not log in as verifier.');
    } finally {
      setSwitching(false);
    }
  };

  const handleSwitchToUser = async () => {
    try {
      setSwitching(true);
      await loginAsDemoUser();
      Alert.alert(
        'Switched to Standard User',
        'Signed in as Alex Rivers (alex.rivers@carbonquest.eco) with USER permissions.'
      );
    } catch (err: any) {
      Alert.alert('Login Error', err.message || 'Could not log in as standard user.');
    } finally {
      setSwitching(false);
    }
  };

  return (
    <ScreenContainer scrollable={true}>
      <Header
        title="Settings & Profile"
        subtitle="Identity & Role Authorization"
        badgeLabel={isAdmin ? 'Administrator' : isVerifier ? 'Auditor' : 'Standard'}
        badgeVariant={isAdmin ? 'warning' : isVerifier ? 'success' : 'neutral'}
      />

      {/* 1. Identity & Role Card */}
      <Card style={styles.card}>
        <View style={styles.profileHeader}>
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: isAdmin
                  ? 'rgba(234, 179, 8, 0.2)'
                  : isVerifier
                  ? 'rgba(16, 185, 129, 0.2)'
                  : 'rgba(56, 189, 248, 0.2)',
              },
            ]}
          >
            <Ionicons
              name={isAdmin ? 'key' : isVerifier ? 'shield-checkmark' : 'person'}
              size={moderateScale(30)}
              color={isAdmin ? '#EAB308' : isVerifier ? theme.primary : theme.status.info}
            />
          </View>
          <View style={styles.profileInfo}>
            <Heading level={3}>{user?.name || 'Guest User'}</Heading>
            <Caption>{user?.email || 'guest@carbonquest.eco'}</Caption>
            <View style={styles.badgeRow}>
              <Badge
                label={`Role: ${user?.role || 'USER'}`}
                variant={isAdmin ? 'warning' : isVerifier ? 'success' : 'neutral'}
              />
              <Badge
                label={token ? 'JWT Active' : 'Local Session'}
                variant={token ? 'info' : 'warning'}
              />
            </View>
          </View>
        </View>

        {/* ADMIN CONTROLS (Only visible to authenticated ADMIN role) */}
        {isAdmin && (
          <View style={[styles.verifierSection, { backgroundColor: 'rgba(234, 179, 8, 0.08)', marginBottom: spacing.sm }]}>
            <View style={styles.verifierHeaderRow}>
              <Ionicons
                name="shield"
                size={moderateScale(20)}
                color="#EAB308"
              />
              <Text bold style={{ marginLeft: 6, color: '#EAB308' }}>
                Admin Operations Console Active
              </Text>
            </View>
            <Caption style={{ marginBottom: spacing.sm }}>
              Manage system users, promote verifiers, audit smart contract transactions, and revoke activities.
            </Caption>
            <Button
              label="Open Admin Console"
              variant="primary"
              size="md"
              fullWidth
              icon={
                <Ionicons
                  name="arrow-forward"
                  size={moderateScale(16)}
                  color={theme.textInverse}
                />
              }
              onPress={() => router.push('/admin-portal')}
            />
          </View>
        )}

        {/* VERIFIER CONTROLS (Only visible to authenticated VERIFIER role) */}
        {isVerifier && (
          <View style={[styles.verifierSection, { backgroundColor: 'rgba(16, 185, 129, 0.08)' }]}>
            <View style={styles.verifierHeaderRow}>
              <Ionicons
                name="shield-checkmark"
                size={moderateScale(20)}
                color={theme.primary}
              />
              <Text bold style={{ marginLeft: 6, color: theme.primary }}>
                Registry Verifier Portal Active
              </Text>
            </View>
            <Caption style={{ marginBottom: spacing.sm }}>
              Your account is authorized to review, verify, or reject green activities with atomic audit logs.
            </Caption>
            <Button
              label="Open Verifier Portal"
              variant="primary"
              size="md"
              fullWidth
              icon={
                <Ionicons
                  name="arrow-forward"
                  size={moderateScale(16)}
                  color={theme.textInverse}
                />
              }
              onPress={() => router.push('/verifier-portal')}
            />
          </View>
        )}

        {/* PUBLIC USER: REQUEST VERIFIER ACCESS & ACCEPT INVITATIONS (Requirement 4) */}
        {!isVerifier && !isAdmin && (
          <View style={[styles.verifierSection, { backgroundColor: 'rgba(56, 189, 248, 0.08)' }]}>
            <View style={styles.verifierHeaderRow}>
              <Ionicons
                name="shield-outline"
                size={moderateScale(20)}
                color={theme.status.info}
              />
              <Text bold style={{ marginLeft: 6, color: theme.status.info }}>
                Environmental Auditor Program
              </Text>
            </View>
            <Caption style={{ marginBottom: spacing.sm }}>
              Citizens with environmental auditing or conservation credentials can apply to become authorized verifiers:
            </Caption>

            {myRequests.length > 0 && (
              <View style={{ marginBottom: spacing.sm }}>
                <Caption style={{ fontWeight: '700' }}>Your Application Status:</Caption>
                {myRequests.slice(0, 1).map((r) => (
                  <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                    <Caption>Requested on {new Date(r.createdAt).toLocaleDateString()}</Caption>
                    <Badge
                      label={r.status}
                      variant={
                        r.status === 'APPROVED'
                          ? 'success'
                          : r.status === 'REJECTED'
                          ? 'error'
                          : r.status === 'CANCELLED'
                          ? 'neutral'
                          : 'warning'
                      }
                    />
                  </View>
                ))}
              </View>
            )}

            <Button
              label={myRequests.some((r) => r.status === 'PENDING') ? 'Application Under Review' : 'Apply for Verifier Role'}
              variant="outline"
              size="sm"
              disabled={myRequests.some((r) => r.status === 'PENDING')}
              onPress={() => setRequestModalVisible(true)}
              icon={<Ionicons name="document-text-outline" size={14} color={theme.primary} />}
            />

            <Button
              label="Request Verifier Access"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => router.push('/request-verifier')}
              icon={<Ionicons name="shield-outline" size={moderateScale(14)} color={theme.textInverse} />}
            />

            <View style={[styles.divider, { backgroundColor: theme.borderLight, marginVertical: spacing.sm }]} />

            {/* Accept Invitation Section */}
            <Caption style={{ fontWeight: '700', marginBottom: 4 }}>Have an Administrator Invitation Token?</Caption>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TextInput
                style={{
                  flex: 1,
                  height: 38,
                  fontSize: 12,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                  borderRadius: radius.md,
                  paddingHorizontal: 8,
                  borderWidth: 1,
                }}
                placeholder="Paste 64-char invitation token"
                placeholderTextColor={theme.textMuted}
                value={invitationTokenInput}
                onChangeText={setInvitationTokenInput}
                autoCapitalize="none"
              />
              <Button
                label={isAcceptingToken ? '...' : 'Accept'}
                size="sm"
                variant="primary"
                loading={isAcceptingToken}
                disabled={isAcceptingToken || !invitationTokenInput.trim()}
                onPress={handleAcceptInvitation}
              />
            </View>
          </View>
        )}
      </Card>

      {/* 2. MetaMask Web3 Wallet Integration Card */}
      <Card style={styles.card}>
        <View style={styles.walletHeaderRow}>
          <View style={styles.walletTitleGroup}>
            <Ionicons name="wallet" size={moderateScale(22)} color="#F6851B" />
            <Heading level={3} style={{ marginLeft: 8 }}>
              MetaMask Web3 Wallet
            </Heading>
          </View>
          <Badge
            label={
              status === 'CONNECTED'
                ? 'Connected'
                : status === 'CONNECTING'
                ? 'Connecting...'
                : status === 'SIGNING'
                ? 'Signing...'
                : status === 'WRONG_NETWORK'
                ? 'Wrong Network'
                : 'Disconnected'
            }
            variant={
              status === 'CONNECTED'
                ? 'success'
                : status === 'WRONG_NETWORK'
                ? 'warning'
                : status === 'CONNECTING' || status === 'SIGNING'
                ? 'info'
                : 'neutral'
            }
          />
        </View>

        <Caption style={{ marginTop: 4, marginBottom: spacing.md }}>
          Connect your MetaMask mobile wallet to verify ownership on Ethereum Sepolia via single-use challenge authentication.
        </Caption>

        {status === 'CONNECTED' && walletAddress ? (
          <View style={styles.connectedWalletContainer}>
            <View style={styles.walletFieldRow}>
              <Caption>Target Network</Caption>
              <Badge label="Ethereum Sepolia (11155111)" variant="eth" />
            </View>

            <View style={styles.walletFieldRow}>
              <Caption>Connected Address</Caption>
              <Text style={styles.monoAddress}>
                {walletAddress}
              </Text>
            </View>

            <View style={styles.walletFieldRow}>
              <Caption>Cryptographic Status</Caption>
              <Badge
                label={isVerifiedOnBackend ? 'Verified & Linked' : 'Signature Required'}
                variant={isVerifiedOnBackend ? 'success' : 'warning'}
              />
            </View>

            <View style={{ marginTop: spacing.md }}>
              <Button
                label="Disconnect Wallet"
                variant="outline"
                size="sm"
                fullWidth
                onPress={disconnectWallet}
                icon={<Ionicons name="log-out-outline" size={moderateScale(14)} color={theme.textPrimary} />}
              />
            </View>
          </View>
        ) : status === 'WRONG_NETWORK' ? (
          <View style={styles.wrongNetworkBox}>
            <Text bold style={{ color: theme.status.warning }}>
              Unsupported Network Detected
            </Text>
            <Caption style={{ marginVertical: 4 }}>
              MetaMask is currently set to chain ID {chainId || 'Unknown'}. CarbonQuest operates on Ethereum Sepolia (11155111).
            </Caption>
            <Button
              label="Switch to Ethereum Sepolia"
              variant="primary"
              size="sm"
              onPress={switchNetworkToSepolia}
            />
          </View>
        ) : (
          <View>
            <View style={styles.networkInfoPill}>
              <Ionicons name="information-circle-outline" size={moderateScale(16)} color={theme.primary} />
              <Caption style={{ marginLeft: 6, flex: 1 }}>
                Zero gas fees required. MetaMask will prompt you to sign a secure backend challenge to verify wallet ownership.
              </Caption>
            </View>

            {errorMessage ? (
              <Caption style={{ color: theme.status.error, marginBottom: spacing.sm }}>
                {errorMessage}
              </Caption>
            ) : null}

            <View style={{ gap: spacing.xs }}>
              <Button
                label={
                  status === 'CONNECTING'
                    ? 'Connecting to MetaMask...'
                    : status === 'SIGNING'
                    ? 'Awaiting Challenge Signature...'
                    : 'Connect MetaMask'
                }
                variant="primary"
                fullWidth
                loading={status === 'CONNECTING' || status === 'SIGNING'}
                disabled={status === 'CONNECTING' || status === 'SIGNING'}
                onPress={connectWallet}
                icon={<Ionicons name="link-outline" size={moderateScale(18)} color={theme.textInverse} />}
              />
              <Button
                label="Connect Verified Demo Wallet"
                variant="outline"
                size="sm"
                fullWidth
                disabled={status === 'CONNECTING' || status === 'SIGNING'}
                onPress={connectDemoWallet}
                icon={<Ionicons name="shield-checkmark-outline" size={moderateScale(16)} color={theme.primary} />}
              />
            </View>
          </View>
        )}
      </Card>

      {/* 3. Safe Development Role & Account Switcher */}
      <Card style={styles.card}>
        <Heading level={3} style={{ marginBottom: 4 }}>
          Role & Access Control (RBAC)
        </Heading>
        <Caption style={{ marginBottom: spacing.md }}>
          Switch between test accounts to verify role-based permissions.
          Normal USERs cannot access verification endpoints (HTTP 403).
        </Caption>

        {switching ? (
          <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: spacing.md }} />
        ) : (
          <View style={styles.roleButtonsCol}>
            <Button
              label="Sign in as Alex Rivers (USER)"
              variant={!isVerifier ? 'primary' : 'outline'}
              size="sm"
              onPress={handleSwitchToUser}
              icon={
                <Ionicons
                  name="person-outline"
                  size={moderateScale(14)}
                  color={!isVerifier ? theme.textInverse : theme.primary}
                />
              }
            />

            <Button
              label="Sign in as Green Auditor (VERIFIER)"
              variant={isVerifier && !isAdmin ? 'primary' : 'outline'}
              size="sm"
              onPress={handleSwitchToVerifier}
              icon={
                <Ionicons
                  name="shield-checkmark-outline"
                  size={moderateScale(14)}
                  color={isVerifier && !isAdmin ? theme.textInverse : theme.primary}
                />
              }
            />

            <Button
              label="Sign in as Registry Admin (ADMIN)"
              variant={isAdmin ? 'primary' : 'outline'}
              size="sm"
              onPress={handleSwitchToAdmin}
              icon={
                <Ionicons
                  name="key-outline"
                  size={moderateScale(14)}
                  color={isAdmin ? theme.textInverse : '#EAB308'}
                />
              }
            />
          </View>
        )}
      </Card>

      {/* 4. Connectivity & Standalone Engine (Play Store Ready) */}
      <Card style={styles.card}>
        <View style={styles.walletHeaderRow}>
          <View style={styles.walletTitleGroup}>
            <Ionicons name="globe-outline" size={moderateScale(20)} color={backendConnected ? theme.status.success : '#38BDF8'} />
            <Heading level={3} style={{ marginLeft: 8 }}>
              Network & Engine Mode
            </Heading>
          </View>
          <Badge
            label={backendConnected ? 'PostgreSQL Live' : 'Standalone Mode'}
            variant={backendConnected ? 'success' : 'info'}
          />
        </View>

        <Caption style={{ marginTop: 4, marginBottom: spacing.sm }}>
          {backendConnected
            ? `Connected to PostgreSQL API server at ${activeApiUrl}. Activities sync with the central database.`
            : 'Play Store Ready: Operating in 100% self-contained standalone mode. Submissions, Keccak-256 evidence hashing, verifications, and admin actions work anywhere on earth without needing the developer Wi-Fi.'}
        </Caption>

        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text bold>Connection Engine</Text>
            <Text variant="secondary">{backendConnected ? 'Central Database' : 'Self-Contained Local Registry'}</Text>
          </View>
          <Button
            label="Check Server"
            size="sm"
            variant="outline"
            onPress={async () => {
              await refreshActivities();
              const h = await checkBackendHealth();
              Alert.alert(
                h.connected ? 'Server Connected' : 'Standalone Mode Active',
                h.connected
                  ? `Connected to PostgreSQL backend at ${h.baseUrl}.`
                  : 'Remote developer server is not reachable on this network. CarbonQuest is running in full Standalone Mode — all features are working normally.'
              );
            }}
          />
        </View>
      </Card>

      {/* 5. App Preferences & Session */}
      <Card style={styles.card}>
        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text bold>Theme Mode</Text>
            <Text variant="secondary">Current: {isDark ? 'Environmental Dark' : 'Clean Mint Light'}</Text>
          </View>
          <Button
            label="Switch"
            size="sm"
            variant="secondary"
            onPress={toggleTheme}
          />
        </View>

        <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text bold>Application Version</Text>
            <Text variant="secondary">v1.0.0 (Sepolia Production-Ready)</Text>
          </View>
          <Badge label="Production Ready" variant="success" />
        </View>

        <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text bold>Account Session</Text>
            <Text variant="secondary">Sign out or switch accounts</Text>
          </View>
          <Button
            label="Sign Out"
            size="sm"
            variant="outline"
            onPress={async () => {
              await logout();
              router.replace('/login');
            }}
          />
        </View>
      </Card>

      {/* Verifier Request Modal */}
      <InteractiveModal
        visible={requestModalVisible}
        onClose={() => setRequestModalVisible(false)}
        title="Apply for Verifier Role"
        subtitle="Environmental Auditor Application"
        iconName="shield-outline"
      >
        <View style={{ gap: spacing.sm }}>
          <Text variant="secondary">
            Authorized verifiers review community environmental activities and anchor cryptographically verified proofs to Ethereum Sepolia.
          </Text>

          <Caption style={{ fontWeight: '700' }}>Qualifications & Audit Intent *</Caption>
          <TextInput
            style={{
              height: 90,
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              borderWidth: 1,
              borderRadius: radius.md,
              padding: spacing.sm,
              fontSize: 13,
              color: theme.textPrimary,
              textAlignVertical: 'top',
            }}
            multiline
            numberOfLines={4}
            placeholder="e.g. Certified environmental auditor with ISO 14064 GHG verification experience."
            placeholderTextColor={theme.textMuted}
            value={requestReason}
            onChangeText={setRequestReason}
          />

          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
            <Button
              label="Cancel"
              variant="outline"
              style={{ flex: 1 }}
              onPress={() => setRequestModalVisible(false)}
            />
            <Button
              label={isSubmittingRequest ? 'Submitting...' : 'Submit Application'}
              variant="primary"
              style={{ flex: 1 }}
              loading={isSubmittingRequest}
              disabled={isSubmittingRequest}
              onPress={handleSubmitRequest}
            />
          </View>
        </View>
      </InteractiveModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.md,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.base,
  },
  profileInfo: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  verifierSection: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  verifierHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  walletHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  connectedWalletContainer: {
    gap: spacing.xs,
  },
  walletFieldRow: {
    flexDirection: 'column',
    gap: 2,
    marginVertical: 4,
  },
  monoAddress: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#8299F8',
  },
  wrongNetworkBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    marginBottom: spacing.sm,
  },
  networkInfoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.sm,
  },
  roleButtonsCol: {
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    marginVertical: spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingText: {
    flex: 1,
    marginRight: spacing.md,
  },
});
