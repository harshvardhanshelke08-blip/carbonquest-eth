/**
 * CarbonQuest Administrator Dashboard & Registry Management Portal
 * Milestone 10 - User Management, Verifier RBAC, Activity Monitoring & Blockchain Auditing
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
  TextInput,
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
  InteractiveModal,
} from '@/components';
import {
  fetchAdminUsersApi,
  updateUserRoleApi,
  fetchAdminVerifiersApi,
  fetchAdminActivitiesApi,
  fetchAdminBlockchainAuditApi,
  adminRevokeActivityApprovalApi,
  fetchAdminVotingConfigApi,
  updateAdminVotingConfigApi,
  initiateFraudInvestigationApi,
  adminRevokeFraudApi,
  fetchAdminVerifierRequestsApi,
  approveAdminVerifierRequestApi,
  rejectAdminVerifierRequestApi,
  removeAdminVerifierApi,
  sendAdminVerifierInvitationApi,
  fetchAdminVerifierInvitationsApi,
  revokeAdminVerifierInvitationApi,
  fetchAdminAuditLogsApi,
  VerifierRequestDto,
  VerifierInvitationDto,
  AuditLogDto,
} from '@/services/api';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { getCategoryDefinition } from '@/constants/categories';
import { ActivityCategory } from '@/types/dashboard';

type AdminTab =
  | 'USERS'
  | 'VERIFIERS'
  | 'REQUESTS'
  | 'INVITATIONS'
  | 'AUDIT_LOGS'
  | 'ACTIVITIES'
  | 'VOTING_CONFIG'
  | 'BLOCKCHAIN';

export default function AdminPortalScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { user, token, isAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('USERS');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Data states
  const [usersList, setUsersList] = useState<any[]>([]);
  const [verifiersList, setVerifiersList] = useState<any[]>([]);
  const [activitiesList, setActivitiesList] = useState<any[]>([]);
  const [blockchainAudit, setBlockchainAudit] = useState<any>(null);
  const [requestsList, setRequestsList] = useState<VerifierRequestDto[]>([]);
  const [invitationsList, setInvitationsList] = useState<VerifierInvitationDto[]>([]);
  const [auditLogsList, setAuditLogsList] = useState<AuditLogDto[]>([]);

  // Voting Config State (Milestone 11 - Feature 2)
  const [minApprovalsRequired, setMinApprovalsRequired] = useState<number>(2);
  const [totalAssignedVerifiers, setTotalAssignedVerifiers] = useState<number>(3);

  // Verifier Request & Invitation Action Modals
  const [rejectRequestModalVisible, setRejectRequestModalVisible] = useState<boolean>(false);
  const [selectedRequestForReject, setSelectedRequestForReject] = useState<VerifierRequestDto | null>(null);
  const [rejectRequestReason, setRejectRequestReason] = useState<string>('');

  const [removeVerifierModalVisible, setRemoveVerifierModalVisible] = useState<boolean>(false);
  const [selectedVerifierForRemove, setSelectedVerifierForRemove] = useState<any>(null);
  const [removeVerifierReason, setRemoveVerifierReason] = useState<string>('');

  const [inviteModalVisible, setInviteModalVisible] = useState<boolean>(false);
  const [inviteEmail, setInviteEmail] = useState<string>('');
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);

  // Fraud Investigation State (Milestone 11 - Feature 6)
  const [investigateModalVisible, setInvestigateModalVisible] = useState<boolean>(false);
  const [selectedActivityForInvestigation, setSelectedActivityForInvestigation] = useState<any>(null);
  const [investigationReason, setInvestigationReason] = useState<string>('');
  const [investigationEvidenceUrl, setInvestigationEvidenceUrl] = useState<string>('');

  // Revocation modal state
  const [revokeModalVisible, setRevokeModalVisible] = useState<boolean>(false);
  const [selectedActivityForRevoke, setSelectedActivityForRevoke] = useState<any>(null);
  const [revokeReason, setRevokeReason] = useState<string>('');

  const loadAdminData = useCallback(async () => {
    if (!token || !isAdmin) return;
    try {
      setIsLoading(true);
      const [users, verifiers, activities, bcAudit, votingConf, requests, invitations, auditLogsRes] = await Promise.all([
        fetchAdminUsersApi(token).catch(() => []),
        fetchAdminVerifiersApi(token).catch(() => []),
        fetchAdminActivitiesApi({}, token).catch(() => []),
        fetchAdminBlockchainAuditApi(token).catch(() => null),
        fetchAdminVotingConfigApi(token).catch(() => ({ minApprovalsRequired: 2, totalAssignedVerifiers: 3 })),
        fetchAdminVerifierRequestsApi(token).catch(() => []),
        fetchAdminVerifierInvitationsApi(token).catch(() => []),
        fetchAdminAuditLogsApi(token, { limit: 100 }).catch(() => ({ logs: [], total: 0 })),
      ]);

      setUsersList(users);
      setVerifiersList(verifiers);
      setActivitiesList(activities);
      setBlockchainAudit(bcAudit);
      setRequestsList(requests);
      setInvitationsList(invitations);
      setAuditLogsList(auditLogsRes.logs || []);
      if (votingConf) {
        setMinApprovalsRequired(votingConf.minApprovalsRequired);
        setTotalAssignedVerifiers(votingConf.totalAssignedVerifiers);
      }
    } catch (err: any) {
      Alert.alert('Admin Sync Error', err.message || 'Could not load administrative data.');
    } finally {
      setIsLoading(false);
    }
  }, [token, isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  // Handle Voting Configuration update (Milestone 11 - Feature 2)
  const handleSaveVotingConfig = async () => {
    if (!token) return;
    try {
      setIsProcessing(true);
      await updateAdminVotingConfigApi(minApprovalsRequired, totalAssignedVerifiers, token);
      Alert.alert('Configuration Saved', 'Majority voting thresholds updated successfully.');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Save Failed', err.message || 'Could not update voting configuration.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Fraud Investigation Workflow (Milestone 11 - Feature 6)
  const handleInitiateInvestigation = async () => {
    if (!selectedActivityForInvestigation || !token) return;
    if (!investigationReason.trim() || investigationReason.trim().length < 5) {
      Alert.alert('Reason Required', 'Please enter a detailed investigation reason (min 5 characters).');
      return;
    }

    try {
      setIsProcessing(true);
      await initiateFraudInvestigationApi(
        selectedActivityForInvestigation.id,
        investigationReason.trim(),
        investigationEvidenceUrl.trim() || undefined,
        token,
        user?.id
      );

      Alert.alert(
        'Investigation Initiated',
        `Fraud investigation opened for "${selectedActivityForInvestigation.title}". Status updated.`
      );
      setInvestigateModalVisible(false);
      setSelectedActivityForInvestigation(null);
      setInvestigationReason('');
      setInvestigationEvidenceUrl('');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not initiate fraud investigation.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Fraud Revocation Workflow (Milestone 11 - Feature 6)
  const handleConfirmRevoke = async () => {
    if (!selectedActivityForRevoke || !token) return;
    if (!revokeReason.trim() || revokeReason.trim().length < 5) {
      Alert.alert('Reason Required', 'A valid revocation reason of at least 5 characters is mandatory.');
      return;
    }

    try {
      setIsProcessing(true);
      const res = await adminRevokeFraudApi(
        selectedActivityForRevoke.id,
        revokeReason.trim(),
        token,
        user?.id
      );

      Alert.alert(
        'Approval Revoked',
        `"${selectedActivityForRevoke.title}" approval has been permanently revoked for confirmed fraud.\n` +
        (res.onChainRevocation?.transactionHash
          ? `On-chain revocation tx: ${res.onChainRevocation.transactionHash.slice(0, 14)}...`
          : 'Permanent audit record preserved.')
      );

      setRevokeModalVisible(false);
      setSelectedActivityForRevoke(null);
      setRevokeReason('');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Revocation Failed', err.message || 'Could not revoke activity approval.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle role modification (User <-> Verifier)
  const handleToggleRole = async (targetUser: any) => {
    if (!token) return;
    const newRole = targetUser.role === 'VERIFIER' ? 'USER' : 'VERIFIER';
    const actionLabel = newRole === 'VERIFIER' ? 'Promote to VERIFIER' : 'Demote to USER';

    Alert.alert(
      'Confirm Role Modification',
      `Are you sure you want to change ${targetUser.name}'s role from ${targetUser.role} to ${newRole}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: actionLabel,
          onPress: async () => {
            try {
              setIsProcessing(true);
              await updateUserRoleApi(targetUser.id, newRole, token);
              Alert.alert('Role Updated', `${targetUser.name} is now assigned the role of ${newRole}.`);
              await loadAdminData();
            } catch (err: any) {
              Alert.alert('Role Update Failed', err.message || 'Could not update user role.');
            } finally {
              setIsProcessing(false);
            }
          },
        },
      ]
    );
  };

  // Handle administrative activity revocation
  const handleConfirmRevocation = async () => {
    if (!selectedActivityForRevoke || !token) return;
    if (!revokeReason.trim() || revokeReason.trim().length < 5) {
      Alert.alert('Compulsory Reason', 'A meaningful revocation reason (minimum 5 characters) is required.');
      return;
    }

    try {
      setIsProcessing(true);
      await adminRevokeActivityApprovalApi(selectedActivityForRevoke.id, revokeReason.trim(), token);
      Alert.alert(
        'Approval Revoked',
        `Approval for "${selectedActivityForRevoke.title}" has been administratively revoked and logged in the audit ledger.`
      );
      setRevokeModalVisible(false);
      setSelectedActivityForRevoke(null);
      setRevokeReason('');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Revocation Error', err.message || 'Could not revoke activity approval.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Approve Verifier Request
  const handleApproveRequest = async (reqItem: VerifierRequestDto) => {
    if (!token) return;
    Alert.alert(
      'Approve Verifier Request',
      `Authorize ${reqItem.user?.name || 'Applicant'} (${reqItem.user?.email}) as an environmental verifier?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve & Authorize',
          onPress: async () => {
            try {
              setIsProcessing(true);
              const res = await approveAdminVerifierRequestApi(reqItem.id, token);
              Alert.alert(
                'Verifier Authorized',
                `Successfully approved verifier access for ${reqItem.user?.name}.\n` +
                  (res.onChainTx ? `On-chain authorization tx: ${res.onChainTx.slice(0, 14)}...` : 'Database role updated.')
              );
              await loadAdminData();
            } catch (err: any) {
              Alert.alert('Approval Error', err.message || 'Could not approve request.');
            } finally {
              setIsProcessing(false);
            }
          },
        },
      ]
    );
  };

  // Handle Reject Verifier Request
  const handleConfirmRejectRequest = async () => {
    if (!selectedRequestForReject || !token) return;
    if (!rejectRequestReason.trim() || rejectRequestReason.trim().length < 5) {
      Alert.alert('Reason Required', 'Please provide a valid rejection explanation (minimum 5 characters).');
      return;
    }

    try {
      setIsProcessing(true);
      await rejectAdminVerifierRequestApi(selectedRequestForReject.id, rejectRequestReason.trim(), token);
      Alert.alert('Request Rejected', 'The verifier application has been rejected and feedback recorded.');
      setRejectRequestModalVisible(false);
      setSelectedRequestForReject(null);
      setRejectRequestReason('');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Rejection Error', err.message || 'Could not reject request.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Remove Verifier
  const handleConfirmRemoveVerifier = async () => {
    if (!selectedVerifierForRemove || !token) return;
    if (!removeVerifierReason.trim() || removeVerifierReason.trim().length < 5) {
      Alert.alert('Reason Required', 'Please provide a valid removal reason of at least 5 characters.');
      return;
    }

    try {
      setIsProcessing(true);
      const res = await removeAdminVerifierApi(selectedVerifierForRemove.id, removeVerifierReason.trim(), token);
      Alert.alert(
        'Verifier Removed',
        `${selectedVerifierForRemove.name} was demoted to USER and permissions revoked immediately.\n` +
          (res.data?.onChainTx ? `On-chain revocation tx: ${res.data.onChainTx.slice(0, 14)}...` : 'Audit trail recorded.')
      );
      setRemoveVerifierModalVisible(false);
      setSelectedVerifierForRemove(null);
      setRemoveVerifierReason('');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Removal Failed', err.message || 'Could not remove verifier.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Send Verifier Invitation
  const handleSendInvitation = async () => {
    if (!token) return;
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address of an existing registered user.');
      return;
    }

    try {
      setIsProcessing(true);
      const inv = await sendAdminVerifierInvitationApi({ email: inviteEmail.trim().toLowerCase() }, token);
      setNewlyCreatedToken(inv.token);
      Alert.alert(
        'Invitation Created',
        `Invitation token created for ${inviteEmail}.\nToken: ${inv.token}\nValid for 7 days.`
      );
      setInviteEmail('');
      await loadAdminData();
    } catch (err: any) {
      Alert.alert('Invitation Failed', err.message || 'Could not send invitation.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Revoke Invitation
  const handleRevokeInvitation = async (invitationId: string) => {
    if (!token) return;
    Alert.alert('Confirm Revocation', 'Are you sure you want to cancel this pending invitation token?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke Token',
        style: 'destructive',
        onPress: async () => {
          try {
            setIsProcessing(true);
            await revokeAdminVerifierInvitationApi(invitationId, token);
            Alert.alert('Token Revoked', 'The verifier invitation has been invalidated.');
            await loadAdminData();
          } catch (err: any) {
            Alert.alert('Revocation Error', err.message || 'Could not revoke invitation.');
          } finally {
            setIsProcessing(false);
          }
        },
      },
    ]);
  };

  // Guard: Restrict non-admins
  if (!isAdmin || !token || !user) {
    return (
      <ScreenContainer>
        <Card variant="outlined" style={styles.accessDeniedCard}>
          <Ionicons
            name="shield-outline"
            size={moderateScale(48)}
            color={theme.status.error}
            style={{ alignSelf: 'center', marginBottom: spacing.md }}
          />
          <Heading level={2} align="center">
            Administrator Access Restricted
          </Heading>
          <Text variant="secondary" align="center" style={{ marginVertical: spacing.md }}>
            You are signed in as {user?.email || 'Guest'} ({user?.role || 'USER'}).
            Only accounts with the ADMIN role can access the central registry management console.
          </Text>
          <Button
            label="Return to Dashboard"
            variant="primary"
            fullWidth
            onPress={() => router.back()}
          />
        </Card>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={true}>
      {/* Top Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={moderateScale(18)} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.headerTextCol}>
          <Heading level={2} style={styles.screenTitle}>
            Registry Admin Console
          </Heading>
          <Caption>Administrator: {user.name} ({user.email})</Caption>
        </View>

        <Pressable
          onPress={loadAdminData}
          hitSlop={8}
          style={({ pressed }) => [
            styles.refreshBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons name="refresh" size={moderateScale(16)} color={theme.primary} />
        </Pressable>
      </View>

      {/* Admin Tab Selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabNavRow}>
        {(
          [
            { key: 'USERS', label: 'Users', icon: 'people-outline' },
            { key: 'VERIFIERS', label: 'Verifiers', icon: 'shield-outline' },
            { key: 'REQUESTS', label: 'Requests', icon: 'hand-left-outline' },
            { key: 'INVITATIONS', label: 'Invitations', icon: 'mail-outline' },
            { key: 'AUDIT_LOGS', label: 'Audit Trail', icon: 'document-text-outline' },
            { key: 'ACTIVITIES', label: 'Activities', icon: 'leaf-outline' },
            { key: 'VOTING_CONFIG', label: 'Voting Config', icon: 'checkbox-outline' },
            { key: 'BLOCKCHAIN', label: 'Blockchain', icon: 'link-outline' },
          ] as const
        ).map((t) => {
          const isActive = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: isActive ? theme.primary : theme.surfaceElevated,
                  borderColor: isActive ? theme.primary : theme.border,
                },
              ]}
            >
              <Ionicons
                name={t.icon as any}
                size={moderateScale(14)}
                color={isActive ? theme.textInverse : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabBtnText,
                  { color: isActive ? theme.textInverse : theme.textSecondary },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Caption style={{ marginTop: spacing.sm }}>Synchronizing registry data...</Caption>
        </View>
      ) : activeTab === 'USERS' ? (
        /* =========================================================================
           TAB 1: USERS & ROLE MANAGEMENT
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>User Management</Heading>
            <Badge label={`${usersList.length} Total`} variant="neutral" />
          </View>
          <Caption style={{ marginBottom: spacing.md }}>
            Administrators can authorize or revoke verifier permissions. Normal users cannot access audit portals.
          </Caption>

          {usersList.map((u) => (
            <Card key={u.id} style={styles.itemCard}>
              <View style={styles.itemHeader}>
                <View style={styles.itemTitleGroup}>
                  <Text bold style={{ fontSize: 15 }}>{u.name}</Text>
                  <Caption>{u.email}</Caption>
                </View>
                <Badge
                  label={u.role}
                  variant={u.role === 'ADMIN' ? 'warning' : u.role === 'VERIFIER' ? 'success' : 'neutral'}
                />
              </View>

              <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

              <View style={styles.itemDetailsRow}>
                <Caption>Joined: {new Date(u.createdAt).toLocaleDateString()}</Caption>
                <Caption>Activities: {u.activitiesCount}</Caption>
                {u.role === 'VERIFIER' && <Caption>Audits: {u.verificationsCount}</Caption>}
              </View>

              {u.walletAddress ? (
                <Caption style={styles.monoSubtext}>Wallet: {u.walletAddress}</Caption>
              ) : null}

              {u.role !== 'ADMIN' && (
                <View style={{ marginTop: spacing.sm }}>
                  <Button
                    label={u.role === 'VERIFIER' ? 'Revoke Verifier Role' : 'Grant Verifier Role'}
                    variant={u.role === 'VERIFIER' ? 'outline' : 'primary'}
                    size="sm"
                    disabled={isProcessing}
                    onPress={() => handleToggleRole(u)}
                    icon={
                      <Ionicons
                        name={u.role === 'VERIFIER' ? 'arrow-down-outline' : 'arrow-up-outline'}
                        size={moderateScale(14)}
                        color={u.role === 'VERIFIER' ? theme.textPrimary : theme.textInverse}
                      />
                    }
                  />
                </View>
              )}
            </Card>
          ))}
        </View>
      ) : activeTab === 'VERIFIERS' ? (
        /* =========================================================================
           TAB 2: VERIFIERS AUDIT PERFORMANCE
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Authorized Verifiers</Heading>
            <Badge label={`${verifiersList.length} Active`} variant="success" />
          </View>
          <Caption style={{ marginBottom: spacing.md }}>
            Environmental auditor performance and verification audit ledger:
          </Caption>

          {verifiersList.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Caption align="center">No accounts are currently assigned the VERIFIER role.</Caption>
            </Card>
          ) : (
            verifiersList.map((v) => (
              <Card key={v.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View>
                    <Text bold style={{ fontSize: 15 }}>{v.name}</Text>
                    <Caption>{v.email}</Caption>
                  </View>
                  <Badge label="VERIFIER" variant="success" />
                </View>

                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                <View style={styles.statsRow}>
                  <View style={styles.statPill}>
                    <Text bold style={{ color: theme.primary }}>{v.totalAudits}</Text>
                    <Caption>Total Audits</Caption>
                  </View>
                  <View style={styles.statPill}>
                    <Text bold style={{ color: theme.status.success }}>{v.approvedCount}</Text>
                    <Caption>Approved</Caption>
                  </View>
                  <View style={styles.statPill}>
                    <Text bold style={{ color: theme.textSecondary }}>{v.rejectedCount}</Text>
                    <Caption>Rejected</Caption>
                  </View>
                </View>

                <View style={{ marginTop: spacing.sm }}>
                  <Button
                    label="Remove Verifier"
                    variant="outline"
                    size="sm"
                    style={{ borderColor: theme.status.error }}
                    textStyle={{ color: theme.status.error }}
                    disabled={isProcessing}
                    onPress={() => {
                      setSelectedVerifierForRemove(v);
                      setRemoveVerifierReason('');
                      setRemoveVerifierModalVisible(true);
                    }}
                    icon={<Ionicons name="trash-outline" size={moderateScale(14)} color={theme.status.error} />}
                  />
                </View>
              </Card>
            ))
          )}
        </View>
      ) : activeTab === 'REQUESTS' ? (
        /* =========================================================================
           TAB: VERIFIER ACCESS REQUESTS (Admin Only Approval Workflow)
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Verifier Access Requests</Heading>
            <Badge
              label={`${requestsList.filter((r) => r.status === 'PENDING').length} Pending`}
              variant="warning"
            />
          </View>
          <Caption style={{ marginBottom: spacing.md }}>
            Review formal applications from citizens requesting auditor authorization:
          </Caption>

          {requestsList.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Caption align="center">No verifier access requests have been submitted yet.</Caption>
            </Card>
          ) : (
            requestsList.map((req) => (
              <Card key={req.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text bold style={{ fontSize: 15 }}>{req.user?.name || 'Applicant'}</Text>
                    <Caption>{req.user?.email}</Caption>
                  </View>
                  <Badge
                    label={req.status}
                    variant={
                      req.status === 'APPROVED'
                        ? 'success'
                        : req.status === 'REJECTED'
                        ? 'error'
                        : req.status === 'CANCELLED'
                        ? 'neutral'
                        : 'warning'
                    }
                  />
                </View>

                {req.walletAddress && (
                  <Caption style={[styles.monoSubtext, { marginTop: 4 }]}>
                    Wallet: {req.walletAddress}
                  </Caption>
                )}

                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                <Caption style={{ fontWeight: '700', marginBottom: 2 }}>Application Statement:</Caption>
                <Text style={{ fontSize: 13, marginBottom: spacing.sm }}>
                  {req.reason}
                </Text>

                {req.rejectionReason && (
                  <View style={[styles.fraudNoticeBox, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: theme.status.error }]}>
                    <Caption style={{ color: theme.status.error, fontWeight: '700' }}>
                      Rejection Reason: {req.rejectionReason}
                    </Caption>
                  </View>
                )}

                <View style={styles.itemDetailsRow}>
                  <Caption>Requested: {new Date(req.createdAt).toLocaleString()}</Caption>
                  {req.reviewedAt && (
                    <Caption>Reviewed: {new Date(req.reviewedAt).toLocaleDateString()}</Caption>
                  )}
                </View>

                {req.status === 'PENDING' && (
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                    <Button
                      label="Reject Request"
                      variant="outline"
                      size="sm"
                      style={{ flex: 1, borderColor: theme.status.error }}
                      textStyle={{ color: theme.status.error }}
                      disabled={isProcessing}
                      onPress={() => {
                        setSelectedRequestForReject(req);
                        setRejectRequestReason('');
                        setRejectRequestModalVisible(true);
                      }}
                      icon={<Ionicons name="close-circle-outline" size={14} color={theme.status.error} />}
                    />
                    <Button
                      label="Approve & Authorize"
                      variant="primary"
                      size="sm"
                      style={{ flex: 1 }}
                      disabled={isProcessing}
                      onPress={() => handleApproveRequest(req)}
                      icon={<Ionicons name="checkmark-circle-outline" size={14} color={theme.textInverse} />}
                    />
                  </View>
                )}
              </Card>
            ))
          )}
        </View>
      ) : activeTab === 'INVITATIONS' ? (
        /* =========================================================================
           TAB: VERIFIER INVITATIONS (Admin Only Direct Invitation Workflow)
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Verifier Invitations</Heading>
            <Button
              label="New Invitation"
              size="sm"
              variant="primary"
              onPress={() => {
                setInviteEmail('');
                setNewlyCreatedToken(null);
                setInviteModalVisible(true);
              }}
              icon={<Ionicons name="add" size={14} color={theme.textInverse} />}
            />
          </View>
          <Caption style={{ marginBottom: spacing.md }}>
            Invite registered users to become environmental auditors with single-use, 7-day tokens:
          </Caption>

          {invitationsList.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Caption align="center">No verifier invitations have been issued yet.</Caption>
            </Card>
          ) : (
            invitationsList.map((inv) => (
              <Card key={inv.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text bold style={{ fontSize: 15 }}>{inv.invitedUser?.name || 'Invited User'}</Text>
                    <Caption>{inv.invitedUser?.email}</Caption>
                  </View>
                  <Badge
                    label={inv.status}
                    variant={
                      inv.status === 'ACCEPTED'
                        ? 'success'
                        : inv.status === 'EXPIRED' || inv.status === 'REVOKED'
                        ? 'error'
                        : 'warning'
                    }
                  />
                </View>

                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                <Caption style={{ fontWeight: '700' }}>Invitation Token:</Caption>
                <Text style={styles.monoSubtext}>{inv.token}</Text>

                <View style={styles.itemDetailsRow}>
                  <Caption>Expires: {new Date(inv.expiresAt).toLocaleDateString()}</Caption>
                  <Caption>Issued: {new Date(inv.createdAt).toLocaleDateString()}</Caption>
                </View>

                {inv.status === 'PENDING' && (
                  <View style={{ marginTop: spacing.sm }}>
                    <Button
                      label="Revoke Token"
                      variant="outline"
                      size="sm"
                      style={{ borderColor: theme.status.error }}
                      textStyle={{ color: theme.status.error }}
                      disabled={isProcessing}
                      onPress={() => handleRevokeInvitation(inv.id)}
                      icon={<Ionicons name="trash-outline" size={14} color={theme.status.error} />}
                    />
                  </View>
                )}
              </Card>
            ))
          )}
        </View>
      ) : activeTab === 'AUDIT_LOGS' ? (
        /* =========================================================================
           TAB: IMMUTABLE AUDIT TRAIL (Governance, RBAC, and Verification History)
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Registry Audit Trail</Heading>
            <Badge label={`${auditLogsList.length} Entries`} variant="neutral" />
          </View>
          <Caption style={{ marginBottom: spacing.md }}>
            Tamper-evident log of administrative actions, verifier authorizations, and status changes:
          </Caption>

          {auditLogsList.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Caption align="center">No audit records logged yet.</Caption>
            </Card>
          ) : (
            auditLogsList.map((log) => (
              <Card key={log.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text bold style={{ fontSize: 14 }}>{log.action.replace(/_/g, ' ')}</Text>
                    <Caption>Actor: {log.actorEmail || 'System'} ({log.actorRole || 'SYSTEM'})</Caption>
                  </View>
                  <Badge label={log.targetType || 'AUDIT'} variant="neutral" />
                </View>

                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                {log.previousState && log.newState && (
                  <View style={styles.itemDetailsRow}>
                    <Caption>State Transition:</Caption>
                    <Text bold style={{ fontSize: 12, color: theme.primary }}>
                      {log.previousState} ➔ {log.newState}
                    </Text>
                  </View>
                )}

                {log.reason && (
                  <Caption style={{ marginTop: 2 }}>Reason: {log.reason}</Caption>
                )}

                {log.txHash && (
                  <Caption style={{ color: theme.primary, marginTop: 2 }}>
                    On-Chain Tx: {log.txHash.slice(0, 16)}...
                  </Caption>
                )}

                <Caption style={{ marginTop: 4, opacity: 0.7 }}>
                  Timestamp: {new Date(log.timestamp).toLocaleString()}
                </Caption>
              </Card>
            ))
          )}
        </View>
      ) : activeTab === 'ACTIVITIES' ? (
        /* =========================================================================
           TAB 3: COMPREHENSIVE ACTIVITY MONITORING & FRAUD WORKFLOW (Milestone 11)
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Registry Activity Monitor</Heading>
            <Badge label={`${activitiesList.length} Records`} variant="neutral" />
          </View>

          {activitiesList.map((act) => {
            const catDef = getCategoryDefinition(act.category as ActivityCategory);
            const approvalsCount = act.verifications?.filter((v: any) => v.decision === 'APPROVED').length || 0;
            const rejectionsCount = act.verifications?.filter((v: any) => v.decision === 'REJECTED').length || 0;

            return (
              <Card key={act.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <Badge label={catDef.label} variant="neutral" />
                  <Badge
                    label={act.isRevoked ? 'REVOKED (FRAUD)' : act.status}
                    variant={
                      act.isRevoked
                        ? 'error'
                        : act.status === 'APPROVED'
                        ? 'success'
                        : act.status === 'REJECTED'
                        ? 'error'
                        : 'warning'
                    }
                  />
                </View>

                {/* Fraud Investigation Warning (Feature 6) */}
                {act.underInvestigation && (
                  <View style={[styles.fraudNoticeBox, { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: theme.status.warning }]}>
                    <Ionicons name="warning-outline" size={moderateScale(16)} color={theme.status.warning} />
                    <Caption style={{ color: theme.status.warning, fontWeight: '700', marginLeft: 6, flex: 1 }}>
                      Under Investigation: {act.investigationReason}
                    </Caption>
                  </View>
                )}

                {/* Revocation Warning (Feature 6) */}
                {act.isRevoked && (
                  <View style={[styles.fraudNoticeBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: theme.status.error }]}>
                    <Ionicons name="close-circle-outline" size={moderateScale(16)} color={theme.status.error} />
                    <Caption style={{ color: theme.status.error, fontWeight: '700', marginLeft: 6, flex: 1 }}>
                      Revocation Reason: {act.revocationReason}
                    </Caption>
                  </View>
                )}

                <Text bold style={{ fontSize: 15, marginVertical: 4 }}>
                  {act.title}
                </Text>
                <Text variant="secondary" numberOfLines={2} style={{ fontSize: 12 }}>
                  {act.description}
                </Text>

                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                <View style={styles.itemDetailsRow}>
                  <Caption>Submitter: {act.user?.name} ({act.user?.email})</Caption>
                  <Caption>📍 {act.location}</Caption>
                </View>

                {/* Multi-Verifier Consensus Progress (Feature 1 & 2) */}
                <View style={styles.itemDetailsRow}>
                  <Caption>Auditor Consensus Votes:</Caption>
                  <Text bold style={{ color: theme.primary, fontSize: 12 }}>
                    {approvalsCount} Approvals, {rejectionsCount} Rejections
                  </Text>
                </View>

                <View style={styles.itemDetailsRow}>
                  <Caption>
                    Blockchain: {act.blockchainStatus}
                  </Caption>
                  {act.transactionHash ? (
                    <Caption style={{ color: theme.primary }}>
                      Tx: {act.transactionHash.slice(0, 10)}...
                    </Caption>
                  ) : null}
                </View>

                {/* Fraud Actions for Approved/Investigated activities (Feature 6) */}
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                  {act.status === 'APPROVED' && !act.underInvestigation && (
                    <Button
                      label="Investigate..."
                      variant="outline"
                      size="sm"
                      style={{ flex: 1, borderColor: theme.status.warning }}
                      textStyle={{ color: theme.status.warning }}
                      onPress={() => {
                        setSelectedActivityForInvestigation(act);
                        setInvestigateModalVisible(true);
                      }}
                      icon={<Ionicons name="search-outline" size={moderateScale(14)} color={theme.status.warning} />}
                    />
                  )}

                  {act.status === 'APPROVED' && (
                    <Button
                      label="Revoke (Fraud)..."
                      variant="outline"
                      size="sm"
                      style={{ flex: 1, borderColor: theme.status.error }}
                      textStyle={{ color: theme.status.error }}
                      onPress={() => {
                        setSelectedActivityForRevoke(act);
                        setRevokeModalVisible(true);
                      }}
                      icon={<Ionicons name="close-circle-outline" size={moderateScale(14)} color={theme.status.error} />}
                    />
                  )}
                </View>
              </Card>
            );
          })}
        </View>
      ) : activeTab === 'VOTING_CONFIG' ? (
        /* =========================================================================
           TAB 4: MAJORITY VOTING CONFIGURATION (Milestone 11 - Feature 2)
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Majority Voting Configuration</Heading>
            <Badge label="Governance Rules" variant="success" />
          </View>

          <Card style={styles.itemCard}>
            <Text variant="secondary" style={{ marginBottom: spacing.md, fontSize: 13 }}>
              Configure the minimum approvals and total verifiers required for an environmental
              activity to reach majority consensus and trigger on-chain anchoring.
            </Text>

            <View style={{ marginBottom: spacing.md }}>
              <Caption style={{ marginBottom: 6, fontWeight: '700' }}>
                Minimum Approvals Required: {minApprovalsRequired}
              </Caption>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Button
                  label="-1"
                  variant="outline"
                  size="sm"
                  disabled={minApprovalsRequired <= 1}
                  onPress={() => setMinApprovalsRequired((prev) => Math.max(1, prev - 1))}
                />
                <Text bold style={{ fontSize: 18, minWidth: 32, textAlign: 'center' }}>
                  {minApprovalsRequired}
                </Text>
                <Button
                  label="+1"
                  variant="outline"
                  size="sm"
                  disabled={minApprovalsRequired >= totalAssignedVerifiers}
                  onPress={() =>
                    setMinApprovalsRequired((prev) => Math.min(totalAssignedVerifiers, prev + 1))
                  }
                />
                <Caption style={{ flex: 1, marginLeft: spacing.xs }}>
                  Minimum independent verifier approvals needed before activity is APPROVED.
                </Caption>
              </View>
            </View>

            <View style={{ marginBottom: spacing.md }}>
              <Caption style={{ marginBottom: 6, fontWeight: '700' }}>
                Total Assigned Verifiers: {totalAssignedVerifiers}
              </Caption>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Button
                  label="-1"
                  variant="outline"
                  size="sm"
                  disabled={totalAssignedVerifiers <= minApprovalsRequired}
                  onPress={() =>
                    setTotalAssignedVerifiers((prev) => Math.max(minApprovalsRequired, prev - 1))
                  }
                />
                <Text bold style={{ fontSize: 18, minWidth: 32, textAlign: 'center' }}>
                  {totalAssignedVerifiers}
                </Text>
                <Button
                  label="+1"
                  variant="outline"
                  size="sm"
                  disabled={totalAssignedVerifiers >= 10}
                  onPress={() => setTotalAssignedVerifiers((prev) => Math.min(10, prev + 1))}
                />
                <Caption style={{ flex: 1, marginLeft: spacing.xs }}>
                  Independent verifier quorum assigned per activity (Default: 3).
                </Caption>
              </View>
            </View>

            <Button
              label={isProcessing ? 'Saving Configuration...' : 'Save Voting Thresholds'}
              variant="primary"
              loading={isProcessing}
              disabled={isProcessing}
              onPress={handleSaveVotingConfig}
            />
          </Card>
        </View>
      ) : (
        /* =========================================================================
           TAB 4: BLOCKCHAIN & TRANSACTION AUDITING
           ========================================================================= */
        <View style={styles.tabContent}>
          <View style={styles.tabHeaderRow}>
            <Heading level={3}>Blockchain System Audit</Heading>
            <Badge label="Ethereum Sepolia" variant="eth" />
          </View>

          {blockchainAudit && (
            <>
              {/* Contract Info Card */}
              <Card style={styles.itemCard}>
                <Heading level={3} style={{ marginBottom: 4 }}>
                  Smart Contract Status
                </Heading>
                <View style={styles.auditRow}>
                  <Caption>Contract Name</Caption>
                  <Text bold>{blockchainAudit.contract.name}</Text>
                </View>
                <View style={styles.auditRow}>
                  <Caption>Address</Caption>
                  <Text style={styles.monoSubtext}>{blockchainAudit.contract.address}</Text>
                </View>
                <View style={styles.auditRow}>
                  <Caption>Chain ID</Caption>
                  <Text bold>{blockchainAudit.contract.chainId} (Sepolia)</Text>
                </View>
                <View style={styles.auditRow}>
                  <Caption>Administrator Deployer</Caption>
                  <Text style={styles.monoSubtext}>{blockchainAudit.contract.administratorAddress}</Text>
                </View>
                <View style={{ marginTop: spacing.sm }}>
                  <Button
                    label="View Contract on Sepolia Etherscan"
                    variant="outline"
                    size="sm"
                    onPress={() => Linking.openURL(`https://sepolia.etherscan.io/address/${blockchainAudit.contract.address}`)}
                    icon={<Ionicons name="open-outline" size={moderateScale(14)} color={theme.primary} />}
                  />
                </View>
              </Card>

              {/* Dedicated Signer Card */}
              <Card style={styles.itemCard}>
                <Heading level={3} style={{ marginBottom: 4 }}>
                  Dedicated Backend Signer
                </Heading>
                <View style={styles.auditRow}>
                  <Caption>Signer Address</Caption>
                  <Text style={styles.monoSubtext}>{blockchainAudit.signer.address}</Text>
                </View>
                <View style={styles.auditRow}>
                  <Caption>Signer Gas Balance</Caption>
                  <Text bold style={{ color: theme.primary }}>
                    {parseFloat(blockchainAudit.signer.balanceEth || '0').toFixed(4)} Sepolia ETH
                  </Text>
                </View>
                <View style={styles.auditRow}>
                  <Caption>On-Chain Role Status</Caption>
                  <Badge
                    label={blockchainAudit.signer.isAuthorizedVerifier ? 'Authorized Verifier' : 'Pending Admin Authorization'}
                    variant={blockchainAudit.signer.isAuthorizedVerifier ? 'success' : 'warning'}
                  />
                </View>
              </Card>

              {/* Transaction Statistics Card */}
              <Card style={styles.itemCard}>
                <Heading level={3} style={{ marginBottom: 4 }}>
                  Transaction Audit Metrics
                </Heading>
                <View style={styles.statsRow}>
                  <View style={styles.statPill}>
                    <Text bold style={{ color: '#8299F8' }}>{blockchainAudit.statistics.confirmedCount}</Text>
                    <Caption>Confirmed</Caption>
                  </View>
                  <View style={styles.statPill}>
                    <Text bold style={{ color: theme.status.warning }}>{blockchainAudit.statistics.pendingCount}</Text>
                    <Caption>Pending</Caption>
                  </View>
                  <View style={styles.statPill}>
                    <Text bold style={{ color: theme.status.error }}>{blockchainAudit.statistics.failedCount}</Text>
                    <Caption>Failed</Caption>
                  </View>
                  <View style={styles.statPill}>
                    <Text bold>{blockchainAudit.statistics.notSubmittedCount}</Text>
                    <Caption>Not Submitted</Caption>
                  </View>
                </View>
              </Card>
            </>
          )}
        </View>
      )}

      {/* Revocation Reason Modal (Feature 6) */}
      {selectedActivityForRevoke && (
        <InteractiveModal
          visible={revokeModalVisible}
          onClose={() => setRevokeModalVisible(false)}
          title="Revoke Approval (Fraud Discovery)"
          subtitle={selectedActivityForRevoke.title}
          iconName="alert-circle"
        >
          <View style={{ gap: spacing.sm }}>
            <Text variant="secondary">
              Revoking approval will permanently mark this activity as fraudulent in PostgreSQL, log the decision in the immutable audit history, and invoke on-chain contract revocation if registered on Ethereum Sepolia.
            </Text>

            <Caption style={{ fontWeight: '700' }}>Mandatory Revocation Reason *</Caption>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              multiline
              numberOfLines={3}
              placeholder="e.g. Audit finding: Photo evidence does not match reported GPS coordinates."
              placeholderTextColor={theme.textMuted}
              value={revokeReason}
              onChangeText={setRevokeReason}
            />

            <Button
              label={isProcessing ? 'Processing Revocation...' : 'Confirm Fraud Revocation'}
              variant="outline"
              size="md"
              loading={isProcessing}
              disabled={isProcessing}
              style={{ borderColor: theme.status.error }}
              textStyle={{ color: theme.status.error }}
              onPress={handleConfirmRevoke}
            />
          </View>
        </InteractiveModal>
      )}

      {/* Fraud Investigation Modal (Feature 6) */}
      {selectedActivityForInvestigation && (
        <InteractiveModal
          visible={investigateModalVisible}
          onClose={() => setInvestigateModalVisible(false)}
          title="Initiate Fraud Investigation"
          subtitle={selectedActivityForInvestigation.title}
          iconName="search"
        >
          <View style={{ gap: spacing.sm }}>
            <Text variant="secondary">
              Initiate an official investigation into suspected fraud, duplicate evidence, or falsified telemetry.
            </Text>

            <Caption style={{ fontWeight: '700' }}>Reason for Investigation *</Caption>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              multiline
              numberOfLines={3}
              placeholder="e.g. Whistleblower reported saplings were never planted at the specified GPS location."
              placeholderTextColor={theme.textMuted}
              value={investigationReason}
              onChangeText={setInvestigationReason}
            />

            <Caption style={{ fontWeight: '700' }}>Supporting Evidence URL (Optional)</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="https://example.com/satellite-audit-evidence.pdf"
              placeholderTextColor={theme.textMuted}
              value={investigationEvidenceUrl}
              onChangeText={setInvestigationEvidenceUrl}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
              <Button
                label="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setInvestigateModalVisible(false)}
              />
              <Button
                label={isProcessing ? 'Starting...' : 'Initiate Investigation'}
                variant="primary"
                style={{ flex: 1 }}
                loading={isProcessing}
                disabled={isProcessing}
                onPress={handleInitiateInvestigation}
              />
            </View>
          </View>
        </InteractiveModal>
      )}

      {/* Remove Verifier Confirmation Modal */}
      {selectedVerifierForRemove && (
        <InteractiveModal
          visible={removeVerifierModalVisible}
          onClose={() => setRemoveVerifierModalVisible(false)}
          title="Remove Authorized Verifier"
          subtitle={`${selectedVerifierForRemove.name} (${selectedVerifierForRemove.email})`}
          iconName="trash-outline"
        >
          <View style={{ gap: spacing.sm }}>
            <Text variant="secondary">
              Demote this verifier back to standard USER role. Verifier permissions will be revoked immediately, and any on-chain auditor authorization will be cancelled.
            </Text>

            <Caption style={{ fontWeight: '700' }}>Mandatory Removal Reason *</Caption>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              multiline
              numberOfLines={3}
              placeholder="e.g. Completed audit term / inactive / policy violation."
              placeholderTextColor={theme.textMuted}
              value={removeVerifierReason}
              onChangeText={setRemoveVerifierReason}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
              <Button
                label="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setRemoveVerifierModalVisible(false)}
              />
              <Button
                label={isProcessing ? 'Removing...' : 'Confirm Removal'}
                variant="outline"
                style={{ flex: 1, borderColor: theme.status.error }}
                textStyle={{ color: theme.status.error }}
                loading={isProcessing}
                disabled={isProcessing}
                onPress={handleConfirmRemoveVerifier}
              />
            </View>
          </View>
        </InteractiveModal>
      )}

      {/* Reject Verifier Request Modal */}
      {selectedRequestForReject && (
        <InteractiveModal
          visible={rejectRequestModalVisible}
          onClose={() => setRejectRequestModalVisible(false)}
          title="Reject Verifier Application"
          subtitle={`${selectedRequestForReject.user?.name} (${selectedRequestForReject.user?.email})`}
          iconName="close-circle-outline"
        >
          <View style={{ gap: spacing.sm }}>
            <Text variant="secondary">
              Provide constructive feedback explaining why the application cannot be accepted at this time.
            </Text>

            <Caption style={{ fontWeight: '700' }}>Mandatory Rejection Reason *</Caption>
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              multiline
              numberOfLines={3}
              placeholder="e.g. Insufficient environmental certification documentation provided."
              placeholderTextColor={theme.textMuted}
              value={rejectRequestReason}
              onChangeText={setRejectRequestReason}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
              <Button
                label="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setRejectRequestModalVisible(false)}
              />
              <Button
                label={isProcessing ? 'Rejecting...' : 'Confirm Rejection'}
                variant="outline"
                style={{ flex: 1, borderColor: theme.status.error }}
                textStyle={{ color: theme.status.error }}
                loading={isProcessing}
                disabled={isProcessing}
                onPress={handleConfirmRejectRequest}
              />
            </View>
          </View>
        </InteractiveModal>
      )}

      {/* Send Verifier Invitation Modal */}
      <InteractiveModal
        visible={inviteModalVisible}
        onClose={() => setInviteModalVisible(false)}
        title="Invite Verifier"
        subtitle="Issue secure 7-day invitation token"
        iconName="mail-outline"
      >
        <View style={{ gap: spacing.sm }}>
          <Text variant="secondary">
            Enter the registered email of the user you want to authorize as an environmental auditor.
          </Text>

          <Caption style={{ fontWeight: '700' }}>Registered User Email *</Caption>
          <TextInput
            style={[
              styles.textInput,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
            placeholder="auditor.candidate@carbonquest.eco"
            placeholderTextColor={theme.textMuted}
            value={inviteEmail}
            onChangeText={setInviteEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          {newlyCreatedToken && (
            <View style={[styles.fraudNoticeBox, { backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: theme.status.success }]}>
              <Caption style={{ fontWeight: '700', color: theme.status.success }}>Generated Token (Valid 7 Days):</Caption>
              <Text style={[styles.monoSubtext, { color: theme.primary, marginTop: 2 }]}>{newlyCreatedToken}</Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
            <Button
              label="Close"
              variant="outline"
              style={{ flex: 1 }}
              onPress={() => setInviteModalVisible(false)}
            />
            <Button
              label={isProcessing ? 'Generating...' : 'Create Invitation'}
              variant="primary"
              style={{ flex: 1 }}
              loading={isProcessing}
              disabled={isProcessing}
              onPress={handleSendInvitation}
            />
          </View>
        </View>
      </InteractiveModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerTextCol: {
    flex: 1,
  },
  screenTitle: {
    fontSize: 20,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabNavRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  tabBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tabContent: {
    marginBottom: spacing.xxl,
  },
  tabHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitleGroup: {
    flex: 1,
  },
  itemDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
    marginVertical: 2,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },
  monoSubtext: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#8299F8',
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statPill: {
    alignItems: 'center',
  },
  auditRow: {
    flexDirection: 'column',
    gap: 2,
    marginVertical: 4,
  },
  accessDeniedCard: {
    padding: spacing.xl,
    marginTop: spacing.xxl,
  },
  loadingContainer: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyCard: {
    padding: spacing.xl,
  },
  textArea: {
    height: 80,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    textAlignVertical: 'top',
    fontSize: 13,
  },
  textInput: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    fontSize: 13,
  },
  fraudNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xs + 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    marginVertical: 4,
  },
});
