/**
 * CarbonQuest Verifier Dashboard & Review Portal
 * Milestone 6 - Secure Activity Verification System
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Image,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useAuth } from '@/hooks/useAuth';
import { useActivities } from '@/hooks/useActivities';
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
  BackendActivityDto,
  VerificationStatsDto,
  fetchVerificationStatsApi,
  fetchPendingActivitiesForVerificationApi,
  fetchBlockchainStatusApi,
  approveActivityApi,
  rejectActivityApi,
  fetchPendingAppealsApi,
  reviewAppealApi,
  AppealDto,
} from '@/services/api';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { getCategoryDefinition } from '@/constants/categories';
import { ActivityCategory } from '@/types/dashboard';

export default function VerifierPortalScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { user, token, isVerifier, loginAsVerifier } = useAuth();
  const { refreshActivities } = useActivities();

  const [activeTab, setActiveTab] = useState<'PENDING' | 'APPEALS'>('PENDING');
  const [stats, setStats] = useState<VerificationStatsDto | null>(null);
  const [pendingList, setPendingList] = useState<BackendActivityDto[]>([]);
  const [appealsList, setAppealsList] = useState<AppealDto[]>([]);
  const [blockchainInfo, setBlockchainInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [selectedActivity, setSelectedActivity] = useState<BackendActivityDto | null>(null);

  // Appeal decision state
  const [selectedAppeal, setSelectedAppeal] = useState<AppealDto | null>(null);
  const [appealReviewNotes, setAppealReviewNotes] = useState<string>('');

  // Rejection modal state
  const [rejectModalVisible, setRejectModalVisible] = useState<boolean>(false);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [rejectError, setRejectError] = useState<string>('');

  // Approval confirmation modal state
  const [approveModalVisible, setApproveModalVisible] = useState<boolean>(false);
  const [approveRemarks, setApproveRemarks] = useState<string>('');

  const REJECTION_REASON_PRESETS = [
    'Incorrect GPS location.',
    'Duplicate photograph.',
    'Insufficient evidence.',
    'Activity could not be physically verified.',
    'Suspicious or manipulated evidence.',
  ];

  const loadVerifierData = useCallback(async () => {
    if (!token || !isVerifier) return;
    try {
      setIsLoading(true);
      const [fetchedStats, fetchedPending, fetchedAppeals, fetchedBc] = await Promise.all([
        fetchVerificationStatsApi(token),
        fetchPendingActivitiesForVerificationApi(token),
        fetchPendingAppealsApi(token).catch(() => []),
        fetchBlockchainStatusApi(token).catch(() => null),
      ]);
      setStats(fetchedStats);
      setPendingList(fetchedPending);
      setAppealsList(fetchedAppeals);
      setBlockchainInfo(fetchedBc);
    } catch (err: any) {
      Alert.alert(
        'Verifier Sync Error',
        err.message || 'Failed to retrieve pending activities from registry.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [token, isVerifier]);

  useEffect(() => {
    loadVerifierData();
  }, [loadVerifierData]);

  // Handle Approval Workflow
  const handleConfirmApproval = async () => {
    if (!selectedActivity || !token) return;

    try {
      setIsProcessing(true);
      const res = await approveActivityApi(
        selectedActivity.id,
        approveRemarks.trim() || undefined,
        token
      );

      const isChainConfirmed = res.activity.blockchainStatus === 'CONFIRMED';
      Alert.alert(
        isChainConfirmed ? 'Activity Approved & Anchored On-Chain' : 'Activity Approved (Database)',
        isChainConfirmed
          ? `"${selectedActivity.title}" was approved and anchored to Ethereum Sepolia.\nTx: ${res.activity.transactionHash?.slice(0, 14)}...`
          : `"${selectedActivity.title}" was approved in PostgreSQL.\nBlockchain status: ${res.activity.blockchainStatus || 'PENDING'}\n${res.activity.blockchainError || ''}`
      );

      setApproveModalVisible(false);
      setSelectedActivity(null);
      setApproveRemarks('');

      // Refresh verifier queue and global activities list
      await Promise.all([loadVerifierData(), refreshActivities()]);
    } catch (err: any) {
      Alert.alert('Approval Failed', err.message || 'Could not approve activity.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Rejection Workflow
  const handleConfirmRejection = async () => {
    if (!selectedActivity || !token) return;

    if (!rejectReason.trim() || rejectReason.trim().length < 5) {
      setRejectError('A meaningful rejection reason (minimum 5 characters) is mandatory.');
      return;
    }

    try {
      setIsProcessing(true);
      await rejectActivityApi(selectedActivity.id, rejectReason.trim(), token);

      Alert.alert(
        'Activity Rejected',
        `"${selectedActivity.title}" was rejected with audit reason logged in PostgreSQL.`
      );

      setRejectModalVisible(false);
      setSelectedActivity(null);
      setRejectReason('');
      setRejectError('');

      // Refresh verifier queue and global activities list
      await Promise.all([loadVerifierData(), refreshActivities()]);
    } catch (err: any) {
      Alert.alert('Rejection Failed', err.message || 'Could not reject activity.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Appeal Review Workflow (Milestone 11 - Feature 4)
  const handleResolveAppeal = async (decision: 'ACCEPTED' | 'REJECTED') => {
    if (!selectedAppeal || !token) return;
    if (!appealReviewNotes.trim() || appealReviewNotes.trim().length < 5) {
      Alert.alert('Required', 'Please enter a review explanation (minimum 5 characters).');
      return;
    }

    try {
      setIsProcessing(true);
      await reviewAppealApi(
        selectedAppeal.id,
        { decision, notes: appealReviewNotes.trim() },
        token,
        user?.id
      );

      Alert.alert(
        'Appeal Decision Recorded',
        decision === 'ACCEPTED'
          ? 'Appeal was accepted. The activity has been reset to PENDING for independent re-audit.'
          : 'Appeal was rejected. Decision logged in permanent audit trail.'
      );

      setSelectedAppeal(null);
      setAppealReviewNotes('');
      await Promise.all([loadVerifierData(), refreshActivities()]);
    } catch (err: any) {
      Alert.alert('Appeal Review Failed', err.message || 'Could not record decision.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Guard: Unauthorized if not verifier
  if (!isVerifier || !token || !user) {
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
            Verifier Access Restricted
          </Heading>
          <Text variant="secondary" align="center" style={{ marginVertical: spacing.md }}>
            You are currently signed in as a standard USER ({user?.email || 'Guest'}).
            Only accounts with the VERIFIER role can access this audit portal.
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
          <Ionicons
            name="arrow-back"
            size={moderateScale(iconSizes.sm)}
            color={theme.textPrimary}
          />
        </Pressable>

        <View style={styles.headerTextGroup}>
          <Heading level={2} style={styles.screenTitle}>
            Registry Verifier Portal
          </Heading>
          <Caption>Auditor Identity: {user.name} ({user.email})</Caption>
        </View>

        <Pressable
          onPress={loadVerifierData}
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

      {/* Quick Verifier Account Switcher for Multi-Auditor Verification */}
      <Card style={[styles.verifierSwitcherCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}>
        <View style={styles.verifierSwitcherHeader}>
          <Ionicons name="people-outline" size={moderateScale(16)} color={theme.primary} />
          <Text bold style={{ marginLeft: 6, fontSize: 13, color: theme.textPrimary }}>
            Active Auditor: {user?.name}
          </Text>
        </View>
        <Caption style={{ marginBottom: spacing.xs }}>
          Switch between independent authorized auditors to cast quorum votes (2-of-3 required):
        </Caption>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.verifierButtonRow}>
          {[
            { num: 1, label: 'Auditor 1: Elena (Lead)', email: 'verifier1@carbonquest.eco' },
            { num: 2, label: 'Auditor 2: Marcus (GIS)', email: 'verifier2@carbonquest.eco' },
            { num: 3, label: 'Auditor 3: Dr. Priya (Biomass)', email: 'verifier3@carbonquest.eco' },
          ].map((v) => {
            const isActive = user?.email?.toLowerCase() === v.email.toLowerCase();
            return (
              <Pressable
                key={v.num}
                onPress={async () => {
                  if (isActive) return;
                  try {
                    setIsLoading(true);
                    await loginAsVerifier(v.num as 1 | 2 | 3);
                  } catch (e: any) {
                    Alert.alert('Switch Verifier Error', e.message);
                  }
                }}
                style={[
                  styles.verifierChip,
                  {
                    backgroundColor: isActive ? theme.primary : theme.surface,
                    borderColor: isActive ? theme.primary : theme.border,
                  },
                ]}
              >
                <Ionicons
                  name={isActive ? 'shield-checkmark' : 'shield-outline'}
                  size={14}
                  color={isActive ? theme.textInverse : theme.textPrimary}
                  style={{ marginRight: 5 }}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: isActive ? '700' : '500',
                    color: isActive ? theme.textInverse : theme.textPrimary,
                  }}
                >
                  {v.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Card>

      {/* Metrics Row */}
      {stats && (
        <View style={styles.statsRow}>
          <Card style={StyleSheet.flatten([styles.statBox, { borderColor: theme.status.warning, borderWidth: 1 }])}>
            <Text bold style={[styles.statValue, { color: theme.status.warning }]}>
              {stats.pendingCount}
            </Text>
            <Caption style={{ fontWeight: '700' }}>Pending Audit</Caption>
          </Card>

          <Card style={StyleSheet.flatten([styles.statBox, { borderColor: theme.status.success, borderWidth: 1 }])}>
            <Text bold style={[styles.statValue, { color: theme.status.success }]}>
              {stats.approvedCount}
            </Text>
            <Caption style={{ fontWeight: '700' }}>Approved</Caption>
          </Card>

          <Card style={StyleSheet.flatten([styles.statBox, { borderColor: theme.textMuted, borderWidth: 1 }])}>
            <Text bold style={[styles.statValue, { color: theme.textSecondary }]}>
              {stats.rejectedCount}
            </Text>
            <Caption style={{ fontWeight: '700' }}>Rejected</Caption>
          </Card>
        </View>
      )}

      {/* Blockchain Status Notice */}
      {blockchainInfo && (
        <Card variant="outlined" style={styles.blockchainCard}>
          <View style={styles.bcHeader}>
            <View style={styles.bcTitleRow}>
              <Ionicons name="link-outline" size={moderateScale(16)} color={theme.primary} />
              <Text bold style={{ marginLeft: 6, fontSize: 13 }}>
                Ethereum Sepolia Ledger
              </Text>
            </View>
            <Badge
              label={blockchainInfo.isAuthorizedVerifier ? 'Verifier Role Active' : 'Signer Auth Pending'}
              variant={blockchainInfo.isAuthorizedVerifier ? 'success' : 'warning'}
            />
          </View>
          <Caption style={{ marginTop: 4, fontSize: 11 }}>
            Signer: {blockchainInfo.signerAddress?.slice(0, 8)}...{blockchainInfo.signerAddress?.slice(-6)} | Balance: {parseFloat(blockchainInfo.balanceEth || '0').toFixed(4)} ETH
          </Caption>
        </Card>
      )}

      {/* Tab Switcher: Pending Activities vs Appeals */}
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.sm }}>
        <Pressable
          onPress={() => setActiveTab('PENDING')}
          style={{
            flex: 1,
            paddingVertical: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: activeTab === 'PENDING' ? theme.primary : theme.surfaceElevated,
            alignItems: 'center',
            borderWidth: 1,
            borderColor: activeTab === 'PENDING' ? theme.primary : theme.border,
          }}
        >
          <Text bold style={{ color: activeTab === 'PENDING' ? theme.textInverse : theme.textPrimary, fontSize: 13 }}>
            Pending Audits ({pendingList.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('APPEALS')}
          style={{
            flex: 1,
            paddingVertical: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: activeTab === 'APPEALS' ? theme.primary : theme.surfaceElevated,
            alignItems: 'center',
            borderWidth: 1,
            borderColor: activeTab === 'APPEALS' ? theme.primary : theme.border,
          }}
        >
          <Text bold style={{ color: activeTab === 'APPEALS' ? theme.textInverse : theme.textPrimary, fontSize: 13 }}>
            Appeals Review ({appealsList.length})
          </Text>
        </Pressable>
      </View>

      {/* ACTIVE TAB: PENDING AUDITS */}
      {activeTab === 'PENDING' && (
        <>
          {/* Section Title */}
          <View style={styles.sectionTitleRow}>
            <Heading level={3}>Activities Awaiting Review</Heading>
            <Badge
              label={`${pendingList.length} Queue`}
              variant={pendingList.length > 0 ? 'warning' : 'neutral'}
            />
          </View>

          {/* Loading Indicator */}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Caption style={{ marginTop: spacing.sm }}>Retrieving pending submissions...</Caption>
            </View>
          ) : pendingList.length === 0 ? (
            <Card variant="outlined" style={styles.emptyCard}>
              <Ionicons
                name="checkmark-done-circle-outline"
                size={moderateScale(48)}
                color={theme.primary}
                style={{ alignSelf: 'center', marginBottom: spacing.sm }}
              />
              <Heading level={3} align="center">
                Verification Queue Clear
              </Heading>
              <Caption align="center">
                All submitted environmental activities have been reviewed. New submissions will appear here.
              </Caption>
            </Card>
          ) : (
            /* List of Pending Activities */
            pendingList.map((item) => {
              const catDef = getCategoryDefinition(item.category as ActivityCategory);
              const isOwnActivity = item.userId === user?.id;
              const hasAlreadyVoted = item.verifications?.some((v: any) => v.verifierId === user?.id);
              const myVote = item.verifications?.find((v: any) => v.verifierId === user?.id);
              const approvalsCount = item.verifications?.filter((v: any) => v.decision === 'APPROVED').length || 0;
              const rejectionsCount = item.verifications?.filter((v: any) => v.decision === 'REJECTED').length || 0;

              return (
                <Card key={item.id} style={styles.reviewCard}>
                  <View style={styles.reviewCardHeader}>
                    <View style={styles.categoryBadgeRow}>
                      <Badge label={catDef.label} variant="neutral" />
                      <Badge label="PENDING AUDIT" variant="warning" />
                      {isOwnActivity && (
                        <Badge label="Your Activity (Read-Only)" variant="neutral" />
                      )}
                      {hasAlreadyVoted && (
                        <Badge label={`Voted: ${myVote?.decision}`} variant="success" />
                      )}
                    </View>
                    <Caption>{new Date(item.activityDate).toLocaleDateString()}</Caption>
                  </View>

                  <Text bold style={styles.activityTitle}>
                    {item.title}
                  </Text>
                  <Text variant="secondary" numberOfLines={2} style={styles.activityDesc}>
                    {item.description}
                  </Text>

                  <View style={styles.metaRow}>
                    <Caption>📍 {item.location}</Caption>
                    <Caption>
                      Submitter: {item.user?.name || 'Anonymous'} ({item.user?.email || 'N/A'})
                    </Caption>
                  </View>

                  {/* Voting Progress */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 }}>
                    <Caption style={{ color: theme.primary, fontWeight: '700' }}>
                      Consensus Progress: {approvalsCount} Approvals, {rejectionsCount} Rejections
                    </Caption>
                  </View>

                  {item.evidenceImageUrl && !item.evidenceImageUrl.startsWith('file:') && (
                    <View style={styles.evidenceRow}>
                      <Ionicons name="image-outline" size={moderateScale(14)} color={theme.primary} />
                      <Caption style={{ color: theme.primary, marginLeft: 4 }}>
                        Cloud Photographic Evidence Attached
                      </Caption>
                    </View>
                  )}

                  <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                  <View style={styles.actionsRow}>
                    {isOwnActivity ? (
                      <Caption style={{ color: theme.status.warning, fontStyle: 'italic' }}>
                        Conflict of Interest: Verifiers cannot review their own submissions.
                      </Caption>
                    ) : hasAlreadyVoted ? (
                      <Caption style={{ color: theme.status.success, fontWeight: '600' }}>
                        Your vote ({myVote?.decision}) is recorded. Awaiting remaining verifier decisions.
                      </Caption>
                    ) : (
                      <>
                        <Button
                          label="Inspect & Decide"
                          variant="primary"
                          size="sm"
                          icon={
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={moderateScale(16)}
                              color={theme.textInverse}
                            />
                          }
                          onPress={() => setSelectedActivity(item)}
                        />
                      </>
                    )}
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}

      {/* ACTIVE TAB: APPEALS REVIEW (Milestone 11 - Feature 4) */}
      {activeTab === 'APPEALS' && (
        <>
          <View style={styles.sectionTitleRow}>
            <Heading level={3}>Appeals Awaiting Resolution</Heading>
            <Badge
              label={`${appealsList.length} Pending`}
              variant={appealsList.length > 0 ? 'warning' : 'neutral'}
            />
          </View>

          {appealsList.length === 0 ? (
            <Card variant="outlined" style={styles.emptyCard}>
              <Ionicons
                name="checkmark-circle-outline"
                size={moderateScale(48)}
                color={theme.primary}
                style={{ alignSelf: 'center', marginBottom: spacing.sm }}
              />
              <Heading level={3} align="center">
                No Pending Appeals
              </Heading>
              <Caption align="center">
                All participant appeals have been resolved by registry auditors.
              </Caption>
            </Card>
          ) : (
            appealsList.map((app) => (
              <Card key={app.id} style={styles.reviewCard}>
                <View style={styles.reviewCardHeader}>
                  <Badge
                    label={app.isRevocationAppeal ? 'REVOCATION APPEAL' : 'REJECTION APPEAL'}
                    variant="warning"
                  />
                  <Caption>{new Date(app.createdAt).toLocaleDateString()}</Caption>
                </View>

                <Text bold style={{ fontSize: 14, marginVertical: 4 }}>
                  Appellant: {app.user?.name} ({app.user?.email})
                </Text>

                <Caption style={{ fontWeight: '700', marginTop: 4 }}>Appealed Statement:</Caption>
                <Text variant="secondary" style={{ fontSize: 13, marginTop: 2 }}>
                  "{app.reason}"
                </Text>

                {app.additionalEvidenceUrl ? (
                  <Caption style={{ color: theme.primary, marginTop: 4 }}>
                    Additional Proof: {app.additionalEvidenceUrl}
                  </Caption>
                ) : null}

                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

                <Button
                  label="Review Appeal"
                  variant="primary"
                  size="sm"
                  onPress={() => {
                    setSelectedAppeal(app);
                    setAppealReviewNotes('');
                  }}
                />
              </Card>
            ))
          )}
        </>
      )}

      {/* =========================================================================
          ACTIVITY DETAIL & DECISION MODAL
         ========================================================================= */}
      {selectedActivity && !rejectModalVisible && !approveModalVisible && (
        <InteractiveModal
          visible={!!selectedActivity}
          onClose={() => setSelectedActivity(null)}
          title={selectedActivity.title}
          subtitle={`Awaiting Official Verification Audit`}
          iconName="shield-checkmark"
        >
          <View style={styles.modalContent}>
            {selectedActivity.evidenceImageUrl &&
            !selectedActivity.evidenceImageUrl.startsWith('file:') ? (
              <View style={styles.modalImageBox}>
                <Image
                  source={{ uri: selectedActivity.evidenceImageUrl }}
                  style={styles.modalPhoto}
                  resizeMode="cover"
                />
              </View>
            ) : null}

            <View style={styles.detailRow}>
              <Caption>Submitter Identity</Caption>
              <Text bold>{selectedActivity.user?.name} ({selectedActivity.user?.email})</Text>
            </View>

            <View style={styles.detailRow}>
              <Caption>Location</Caption>
              <Text bold>📍 {selectedActivity.location}</Text>
            </View>

            <View style={styles.detailRow}>
              <Caption>Date of Action</Caption>
              <Text bold>{new Date(selectedActivity.activityDate).toDateString()}</Text>
            </View>

            <View style={styles.detailRow}>
              <Caption>Current Status</Caption>
              <Badge label="PENDING VERIFICATION" variant="warning" />
            </View>

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            <Caption style={{ fontWeight: '700', marginBottom: spacing.xs }}>
              SUBMISSION LOG DESCRIPTION
            </Caption>
            <Text variant="secondary" style={styles.modalDesc}>
              {selectedActivity.description}
            </Text>

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            {/* Decision Buttons */}
            <View style={styles.decisionButtonsRow}>
              <Button
                label="Reject..."
                variant="outline"
                size="md"
                style={{ flex: 1, marginRight: spacing.sm, borderColor: theme.status.error }}
                textStyle={{ color: theme.status.error }}
                onPress={() => setRejectModalVisible(true)}
              />
              <Button
                label="Approve Activity"
                variant="primary"
                size="md"
                style={{ flex: 1 }}
                onPress={() => setApproveModalVisible(true)}
              />
            </View>
          </View>
        </InteractiveModal>
      )}

      {/* =========================================================================
          APPROVE CONFIRMATION MODAL
         ========================================================================= */}
      {selectedActivity && approveModalVisible && (
        <InteractiveModal
          visible={approveModalVisible}
          onClose={() => setApproveModalVisible(false)}
          title="Confirm Activity Approval"
          subtitle={selectedActivity.title}
          iconName="checkmark-circle"
        >
          <View style={styles.modalContent}>
            <Text variant="secondary">
              Are you sure you want to approve this environmental activity?
              This action will update its status to APPROVED and log an immutable audit record in PostgreSQL.
            </Text>

            <View style={{ marginVertical: spacing.md }}>
              <Caption style={{ marginBottom: 4 }}>Auditor Remarks (Optional)</Caption>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
                placeholder="e.g. Verified coordinates and photo proof"
                placeholderTextColor={theme.textMuted}
                value={approveRemarks}
                onChangeText={setApproveRemarks}
              />
            </View>

            <Button
              label={isProcessing ? 'Processing Approval...' : 'Confirm & Log Approval'}
              variant="primary"
              size="lg"
              fullWidth
              loading={isProcessing}
              disabled={isProcessing}
              onPress={handleConfirmApproval}
            />
          </View>
        </InteractiveModal>
      )}

      {/* =========================================================================
          REJECT WITH MANDATORY REASON MODAL
         ========================================================================= */}
      {selectedActivity && rejectModalVisible && (
        <InteractiveModal
          visible={rejectModalVisible}
          onClose={() => {
            setRejectModalVisible(false);
            setRejectError('');
          }}
          title="Mandatory Rejection Audit"
          subtitle={selectedActivity.title}
          iconName="close-circle"
        >
          <View style={styles.modalContent}>
            <Text variant="secondary">
              A clear, meaningful rejection reason is required by registry compliance rules.
              This reason will be recorded in the verification audit ledger.
            </Text>

            <View style={{ marginVertical: spacing.md }}>
              <Caption style={{ marginBottom: 4, fontWeight: '700' }}>
                Rejection Reason (Compulsory, min 5 chars) <Text style={{ color: theme.status.error }}>*</Text>
              </Caption>

              {/* Preset Reason Chips (Feature 3) */}
              <Caption style={{ marginBottom: 6, fontSize: 11 }}>Quick Compliance Presets:</Caption>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                {REJECTION_REASON_PRESETS.map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      setRejectReason(preset);
                      if (rejectError) setRejectError('');
                    }}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                      borderRadius: radius.full,
                      backgroundColor: theme.surfaceElevated,
                      borderWidth: 1,
                      borderColor: rejectReason === preset ? theme.primary : theme.border,
                    }}
                  >
                    <Caption
                      style={{
                        fontSize: 11,
                        color: rejectReason === preset ? theme.primary : theme.textSecondary,
                        fontWeight: rejectReason === preset ? '700' : '400',
                      }}
                    >
                      {preset}
                    </Caption>
                  </Pressable>
                ))}
              </View>

              <TextInput
                style={[
                  styles.textArea,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: rejectError ? theme.status.error : theme.border,
                    color: theme.textPrimary,
                  },
                ]}
                multiline
                numberOfLines={3}
                placeholder="e.g. Insufficient photo evidence provided; tree sapling count cannot be verified."
                placeholderTextColor={theme.textMuted}
                value={rejectReason}
                onChangeText={(text) => {
                  setRejectReason(text);
                  if (rejectError) setRejectError('');
                }}
              />
              {rejectError ? (
                <Caption style={{ color: theme.status.error, marginTop: 4 }}>
                  {rejectError}
                </Caption>
              ) : null}
            </View>

            <Button
              label={isProcessing ? 'Logging Rejection...' : 'Confirm Rejection'}
              variant="outline"
              size="lg"
              fullWidth
              loading={isProcessing}
              disabled={isProcessing}
              style={{ borderColor: theme.status.error }}
              textStyle={{ color: theme.status.error }}
              onPress={handleConfirmRejection}
            />
          </View>
        </InteractiveModal>
      )}

      {/* =========================================================================
          APPEAL RESOLUTION MODAL (Milestone 11 - Feature 4)
         ========================================================================= */}
      {selectedAppeal && (
        <InteractiveModal
          visible={!!selectedAppeal}
          onClose={() => setSelectedAppeal(null)}
          title="Resolve Participant Appeal"
          subtitle={`Submitted by ${selectedAppeal.user?.name || 'Appellant'}`}
          iconName="help-buoy"
        >
          <View style={styles.modalContent}>
            <Text bold style={{ fontSize: 13, color: theme.primary, marginBottom: 4 }}>
              Appellant Statement:
            </Text>
            <Card variant="outlined" style={{ padding: spacing.sm, marginBottom: spacing.md }}>
              <Text variant="secondary" style={{ fontSize: 13 }}>
                "{selectedAppeal.reason}"
              </Text>
              {selectedAppeal.additionalEvidenceUrl ? (
                <Caption style={{ marginTop: 4, color: theme.primary }}>
                  Attached Evidence: {selectedAppeal.additionalEvidenceUrl}
                </Caption>
              ) : null}
            </Card>

            <Caption style={{ marginBottom: 4, fontWeight: '700' }}>
              Auditor Verdict Explanation (Mandatory) *
            </Caption>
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
              placeholder="Explain the audit verdict notes..."
              placeholderTextColor={theme.textMuted}
              value={appealReviewNotes}
              onChangeText={setAppealReviewNotes}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <Button
                label="Reject Appeal"
                variant="outline"
                style={{ flex: 1, borderColor: theme.status.error }}
                textStyle={{ color: theme.status.error }}
                loading={isProcessing}
                disabled={isProcessing}
                onPress={() => handleResolveAppeal('REJECTED')}
              />
              <Button
                label="Accept Appeal"
                variant="primary"
                style={{ flex: 1 }}
                loading={isProcessing}
                disabled={isProcessing}
                onPress={() => handleResolveAppeal('ACCEPTED')}
              />
            </View>
          </View>
        </InteractiveModal>
      )}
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
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerTextGroup: {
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
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.base,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  statValue: {
    fontSize: 24,
    marginBottom: 2,
  },
  blockchainCard: {
    padding: spacing.sm + 2,
    marginBottom: spacing.base,
  },
  bcHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bcTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  loadingContainer: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyCard: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  reviewCard: {
    marginBottom: spacing.md,
  },
  reviewCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  categoryBadgeRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  activityTitle: {
    fontSize: 16,
    marginVertical: 4,
  },
  activityDesc: {
    fontSize: 13,
    marginBottom: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  evidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  accessDeniedCard: {
    marginTop: spacing.xl,
    padding: spacing.xl,
  },
  modalContent: {
    paddingVertical: spacing.sm,
  },
  modalImageBox: {
    height: 160,
    borderRadius: radius.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  modalPhoto: {
    width: '100%',
    height: '100%',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  decisionButtonsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  textInput: {
    height: 44,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 14,
  },
  textArea: {
    height: 80,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  verifierSwitcherCard: {
    marginBottom: spacing.md,
    padding: spacing.sm,
    borderWidth: 1,
  },
  verifierSwitcherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  verifierButtonRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: 4,
  },
  verifierChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    marginRight: 6,
  },
});
