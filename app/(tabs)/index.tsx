/**
 * CarbonQuest Home Dashboard Screen
 * Milestone 4 - Connected to PostgreSQL Backend REST API
 */

import React, { useState, useMemo } from 'react';
import { View, StyleSheet, Image, Pressable, Alert, Linking, Platform, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useActivities } from '@/hooks/useActivities';
import { useAuth } from '@/hooks/useAuth';
import { submitActivityAppealApi } from '@/services/api';
import {
  ScreenContainer,
  DashboardHeader,
  ImpactOverviewCard,
  StatGrid,
  QuickActions,
  RecentActivitiesSection,
  InteractiveModal,
  Card,
  Badge,
  Button,
  Heading,
  Text,
  Caption,
  ConnectWalletModal,
} from '@/components';
import {
  DEMO_USER,
  DEMO_NOTIFICATIONS,
} from '@/constants/dashboardData';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardActivity } from '@/types/dashboard';

type ActiveModalType =
  | 'achievements'
  | 'campaigns'
  | 'notifications'
  | 'activity_detail'
  | null;

export default function HomeDashboardScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();

  // Reactive Activities from PostgreSQL Backend & AsyncStorage cache
  const {
    activities,
    isLoading,
    isError,
    errorMessage,
    backendConnected,
    activeApiUrl,
    refreshActivities,
  } = useActivities();

  // User and notifications state
  const [userData] = useState(DEMO_USER);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);

  // Interactive Modal State
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [selectedActivity, setSelectedActivity] = useState<DashboardActivity | null>(null);

  // Appeal Modal State (Milestone 11 - Features 4 & 6)
  const { user, token } = useAuth();
  const [appealModalVisible, setAppealModalVisible] = useState<boolean>(false);
  const [appealReason, setAppealReason] = useState<string>('');
  const [appealEvidenceUrl, setAppealEvidenceUrl] = useState<string>('');
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState<boolean>(false);

  const handleSubmitAppeal = async () => {
    if (!selectedActivity) return;
    if (!appealReason.trim() || appealReason.trim().length < 5) {
      Alert.alert('Invalid Appeal', 'Please provide a clear explanation of at least 5 characters.');
      return;
    }

    try {
      setIsSubmittingAppeal(true);
      await submitActivityAppealApi(
        selectedActivity.id,
        {
          reason: appealReason.trim(),
          additionalEvidenceUrl: appealEvidenceUrl.trim() || undefined,
          isRevocationAppeal: Boolean(selectedActivity.isRevoked),
        },
        token || '',
        user?.id
      );

      Alert.alert(
        'Appeal Submitted',
        'Your appeal has been registered and assigned for independent re-review.'
      );
      setAppealModalVisible(false);
      setAppealReason('');
      setAppealEvidenceUrl('');
      await refreshActivities();
    } catch (err: any) {
      Alert.alert('Appeal Error', err.message || 'Could not submit appeal.');
    } finally {
      setIsSubmittingAppeal(false);
    }
  };

  // Dynamic statistics calculated from live PostgreSQL activities
  const verifiedCount = useMemo(
    () => activities.filter((a) => a.status === 'verified').length,
    [activities]
  );

  const pendingCount = useMemo(
    () => activities.filter((a) => a.status === 'pending' || a.status === 'in_review').length,
    [activities]
  );

  const totalPoints = useMemo(
    () => activities.filter((a) => a.status === 'verified').reduce((sum, a) => sum + (a.points || 0), 0),
    [activities]
  );

  const totalCO2Kg = useMemo(() => {
    return activities
      .filter((a) => a.status === 'verified')
      .reduce((sum, a) => {
        const val = parseFloat(a.impactValue || '0');
        return sum + (isNaN(val) ? 0 : val);
      }, 0);
  }, [activities]);

  const liveImpactScore = useMemo(() => {
    const score = totalPoints;
    const maxScore = Math.max(1000, Math.ceil((score + 100) / 500) * 500);
    const progress = Math.min(100, Math.round((score / maxScore) * 100));
    return {
      score,
      maxScore,
      tier: score >= 500 ? 'Forest Guardian' : score >= 100 ? 'Sprout Guardian' : 'Seedling Pioneer',
      verifiedActivitiesCount: verifiedCount,
      co2EquivalentOffsetKg: totalCO2Kg,
      progressPercentage: progress,
      nextTierTitle: score >= 500 ? 'Climate Champion' : 'Forest Guardian',
      pointsToNextTier: Math.max(0, 100 - (score % 100)),
    };
  }, [totalPoints, verifiedCount, totalCO2Kg]);

  const liveStatistics = useMemo(() => {
    return [
      {
        id: 'stat-verified',
        label: 'Verified Activities',
        value: verifiedCount,
        trendText: pendingCount > 0 ? `${pendingCount} pending verification` : 'Clean Registry',
        trendPositive: true,
        iconName: 'checkmark-done-circle' as const,
      },
      {
        id: 'stat-points',
        label: 'Green Points Earned',
        value: totalPoints,
        unit: 'PTS',
        trendText: totalPoints > 0 ? `${totalPoints} lifetime points` : 'Submit to earn points',
        trendPositive: true,
        iconName: 'leaf' as const,
      },
      {
        id: 'stat-campaigns',
        label: 'Total Submissions',
        value: activities.length,
        trendText: `${pendingCount} pending, ${verifiedCount} approved`,
        trendPositive: true,
        iconName: 'globe-outline' as const,
      },
    ];
  }, [verifiedCount, pendingCount, totalPoints, activities.length]);

  // Handlers for Quick Actions
  const handleOpenSubmit = () => {
    router.push('/submit-activity');
  };

  const handleOpenAchievements = () => {
    setActiveModal('achievements');
  };

  const handleOpenCampaigns = () => {
    setActiveModal('campaigns');
  };

  const handleOpenNotifications = () => {
    setActiveModal('notifications');
  };

  const handleSelectActivity = (activity: DashboardActivity) => {
    setSelectedActivity(activity);
    setActiveModal('activity_detail');
  };

  const handleCloseModal = () => {
    setActiveModal(null);
    setSelectedActivity(null);
  };

  const handleMarkNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <ScreenContainer>
      {/* 1. HEADER */}
      <DashboardHeader
        user={userData}
        onPressNotifications={handleOpenNotifications}
        onPressProfile={() => router.push('/profile')}
      />

      {/* Database Connection Status Bar */}
      <View style={styles.dbStatusRow}>
        <View style={styles.dbStatusLeft}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: backendConnected
                  ? theme.status.success
                  : '#38BDF8',
              },
            ]}
          />
          <View>
            <Caption style={{ fontWeight: '700' }}>
              {backendConnected
                ? 'PostgreSQL Database Connected'
                : 'Standalone Mode (Zero Wi-Fi Required)'}
            </Caption>
            <Caption style={{ fontSize: 10, opacity: 0.8 }}>
              {backendConnected ? `Live Server: ${activeApiUrl}` : 'Play Store Ready • Fully Functional Offline'}
            </Caption>
          </View>
        </View>

        <Pressable
          onPress={refreshActivities}
          hitSlop={8}
          style={({ pressed }) => [
            styles.syncPill,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons
            name="cloud-outline"
            size={moderateScale(12)}
            color={theme.primary}
          />
          <Caption style={{ color: theme.primary, fontWeight: '700', fontSize: 10 }}>
            Sync API
          </Caption>
        </Pressable>
      </View>

      {/* Connection Notice if error occurs */}
      {isError && (
        <Card variant="outlined" style={styles.errorNoticeCard}>
          <View style={styles.errorNoticeRow}>
            <Ionicons
              name="alert-circle-outline"
              size={moderateScale(18)}
              color={theme.status.warning}
            />
            <View style={styles.errorTextCol}>
              <Text bold style={{ fontSize: 12 }}>
                Backend Connection Notice
              </Text>
              <Caption>
                {errorMessage || 'Unable to connect to PostgreSQL server. Displaying local cache.'}
              </Caption>
            </View>
            <Button
              label="Retry"
              size="sm"
              variant="outline"
              onPress={refreshActivities}
            />
          </View>
        </Card>
      )}

      {/* 2. ENVIRONMENTAL IMPACT CARD */}
      <ImpactOverviewCard
        impact={liveImpactScore}
        onPressDetails={() => router.push('/impact')}
      />

      {/* 3. STATISTICS SECTION */}
      <View style={styles.sectionHeaderRow}>
        <Heading level={3} style={styles.sectionTitle}>
          Impact Analytics
        </Heading>
        <Caption>{activities.length} Total in Database</Caption>
      </View>
      <StatGrid
        statistics={liveStatistics}
        onPressItem={(stat) => {
          if (stat.id === 'stat-verified') {
            router.push('/impact');
          } else if (stat.id === 'stat-campaigns') {
            handleOpenCampaigns();
          } else {
            handleOpenAchievements();
          }
        }}
      />

      {/* 4. PLATFORM NAVIGATION TILES */}
      <View style={styles.sectionHeaderRow}>
        <Heading level={3} style={styles.sectionTitle}>
          Platform Navigation
        </Heading>
        <Caption>Core Systems & Consoles</Caption>
      </View>
      <View style={styles.navGrid}>
        <Pressable
          style={({ pressed }) => [
            styles.navTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => router.push('/submit-activity')}
        >
          <View style={[styles.navTileIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
            <Ionicons name="leaf" size={moderateScale(20)} color="#10B981" />
          </View>
          <Text bold style={styles.navTileTitle}>Log Activity</Text>
          <Caption style={styles.navTileSubtitle}>Photo Evidence</Caption>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.navTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => router.push('/impact')}
        >
          <View style={[styles.navTileIcon, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
            <Ionicons name="analytics" size={moderateScale(20)} color="#38BDF8" />
          </View>
          <Text bold style={styles.navTileTitle}>Impact & Audit</Text>
          <Caption style={styles.navTileSubtitle}>History & Filters</Caption>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.navTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => router.push('/verifier-portal')}
        >
          <View style={[styles.navTileIcon, { backgroundColor: 'rgba(139, 92, 246, 0.15)' }]}>
            <Ionicons name="shield-checkmark" size={moderateScale(20)} color="#8B5CF6" />
          </View>
          <Text bold style={styles.navTileTitle}>Verifier Portal</Text>
          <Caption style={styles.navTileSubtitle}>Review Submissions</Caption>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.navTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => router.push('/admin-portal')}
        >
          <View style={[styles.navTileIcon, { backgroundColor: 'rgba(234, 179, 8, 0.15)' }]}>
            <Ionicons name="key" size={moderateScale(20)} color="#EAB308" />
          </View>
          <Text bold style={styles.navTileTitle}>Admin Console</Text>
          <Caption style={styles.navTileSubtitle}>Users & Consensus</Caption>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.navTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => router.push('/wallet')}
        >
          <View style={[styles.navTileIcon, { backgroundColor: 'rgba(236, 72, 153, 0.15)' }]}>
            <Ionicons name="wallet" size={moderateScale(20)} color="#EC4899" />
          </View>
          <Text bold style={styles.navTileTitle}>Web3 Wallet</Text>
          <Caption style={styles.navTileSubtitle}>MetaMask & Sepolia</Caption>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.navTile,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={() => router.push('/profile')}
        >
          <View style={[styles.navTileIcon, { backgroundColor: 'rgba(100, 116, 139, 0.15)' }]}>
            <Ionicons name="person-circle" size={moderateScale(20)} color="#94A3B8" />
          </View>
          <Text bold style={styles.navTileTitle}>Roles & Profile</Text>
          <Caption style={styles.navTileSubtitle}>Account Switcher</Caption>
        </Pressable>
      </View>

      {/* 5. QUICK ACTIONS */}
      <View style={styles.sectionHeaderRow}>
        <Heading level={3} style={styles.sectionTitle}>
          Quick Actions
        </Heading>
        <Caption>PostgreSQL Verified Actions</Caption>
      </View>
      <QuickActions
        onSubmitActivity={handleOpenSubmit}
        onViewAchievements={handleOpenAchievements}
        onExploreCampaigns={handleOpenCampaigns}
      />

      {/* 5. RECENT ACTIVITIES WITH DATABASE DATA */}
      <RecentActivitiesSection
        activities={activities}
        isLoading={isLoading}
        onSelectActivity={handleSelectActivity}
        onViewAll={() => router.push('/impact')}
        onRefresh={refreshActivities}
      />

      {/* =========================================================================
          INTERACTIVE MODALS
         ========================================================================= */}

      {/* MODAL 1: ACHIEVEMENTS SHOWCASE */}
      <InteractiveModal
        visible={activeModal === 'achievements'}
        onClose={handleCloseModal}
        title="Eco Achievements"
        subtitle="Badges & Milestones Earned"
        iconName="trophy"
      >
        <View style={styles.modalListContainer}>
          {[
            {
              id: 'ach-1',
              title: 'Forest Guardian I',
              desc: 'Planted 25+ verified saplings across certified projects',
              unlocked: true,
              tier: 'Gold',
              icon: 'shield-checkmark',
            },
            {
              id: 'ach-2',
              title: 'Clean Kilowatt Hero',
              desc: 'Contributed 50+ kWh solar power to local grid',
              unlocked: true,
              tier: 'Silver',
              icon: 'sunny',
            },
            {
              id: 'ach-3',
              title: 'Zero-Emission Commuter',
              desc: 'Logged 100+ km of zero-carbon bicycle travel',
              unlocked: true,
              tier: 'Bronze',
              icon: 'bicycle',
            },
            {
              id: 'ach-4',
              title: 'PostgreSQL Sync Pioneer',
              desc: 'Persist environmental data to remote database',
              unlocked: backendConnected,
              tier: 'Milestone 4',
              icon: 'server',
            },
          ].map((ach) => (
            <Card
              key={ach.id}
              variant={ach.unlocked ? 'default' : 'outlined'}
              style={styles.achCard}
            >
              <View style={styles.achRow}>
                <View
                  style={[
                    styles.achIconWrapper,
                    {
                      backgroundColor: ach.unlocked
                        ? 'rgba(16, 185, 129, 0.15)'
                        : theme.surfaceElevated,
                    },
                  ]}
                >
                  <Ionicons
                    name={ach.icon as any}
                    size={moderateScale(22)}
                    color={ach.unlocked ? theme.primary : theme.textMuted}
                  />
                </View>

                <View style={styles.achTextCol}>
                  <View style={styles.achTitleRow}>
                    <Text bold style={styles.achTitle}>
                      {ach.title}
                    </Text>
                    <Badge
                      label={ach.tier}
                      variant={ach.unlocked ? 'success' : 'neutral'}
                    />
                  </View>
                  <Caption>{ach.desc}</Caption>
                </View>
              </View>
            </Card>
          ))}
        </View>
      </InteractiveModal>

      {/* MODAL 2: EXPLORE CAMPAIGNS */}
      <InteractiveModal
        visible={activeModal === 'campaigns'}
        onClose={handleCloseModal}
        title="Environmental Campaigns"
        subtitle="Join community-driven initiatives"
        iconName="compass"
      >
        <View style={styles.modalListContainer}>
          {[
            {
              id: 'camp-1',
              name: 'Amazon Rainforest Buffer Zone',
              sponsor: 'Global Canopy Alliance',
              progress: '84% funded',
              joined: true,
            },
            {
              id: 'camp-2',
              name: 'Pacific Barrier Ocean Interceptor',
              sponsor: 'Ocean Blue Initiative',
              progress: '62% funded',
              joined: false,
            },
            {
              id: 'camp-3',
              name: 'Community Rooftop Solar Cooperative',
              sponsor: 'Clean Energy Commons',
              progress: '91% funded',
              joined: false,
            },
          ].map((camp) => (
            <Card key={camp.id} style={styles.campCard}>
              <View style={styles.campHeader}>
                <View style={styles.campTitleGroup}>
                  <Text bold style={styles.campTitle}>
                    {camp.name}
                  </Text>
                  <Caption>{camp.sponsor}</Caption>
                </View>
                <Badge
                  label={camp.joined ? 'Joined' : 'Open'}
                  variant={camp.joined ? 'success' : 'info'}
                />
              </View>

              <View style={styles.campFooter}>
                <Caption style={{ color: theme.primary }}>{camp.progress}</Caption>
                <Button
                  label={camp.joined ? 'View Progress' : 'Join Campaign'}
                  size="sm"
                  variant={camp.joined ? 'outline' : 'primary'}
                  onPress={() => {
                    Alert.alert(
                      'Campaign Status',
                      `You are participating in ${camp.name}.`
                    );
                  }}
                />
              </View>
            </Card>
          ))}
        </View>
      </InteractiveModal>

      {/* MODAL 3: NOTIFICATIONS */}
      <InteractiveModal
        visible={activeModal === 'notifications'}
        onClose={handleCloseModal}
        title="Notifications"
        subtitle="System & verification updates"
        iconName="notifications"
        primaryButtonLabel="Mark All Read"
        onPrimaryButtonPress={handleMarkNotificationsRead}
      >
        <View style={styles.modalListContainer}>
          {notifications.map((notif) => (
            <Card
              key={notif.id}
              variant={notif.read ? 'outlined' : 'elevated'}
              style={styles.notifCard}
            >
              <View style={styles.notifRow}>
                <View
                  style={[
                    styles.notifIcon,
                    {
                      backgroundColor: notif.read
                        ? theme.surfaceElevated
                        : 'rgba(16, 185, 129, 0.15)',
                    },
                  ]}
                >
                  <Ionicons
                    name={notif.icon as any}
                    size={moderateScale(18)}
                    color={notif.read ? theme.textSecondary : theme.primary}
                  />
                </View>
                <View style={styles.notifTextCol}>
                  <View style={styles.notifHeaderRow}>
                    <Text bold style={styles.notifTitle}>
                      {notif.title}
                    </Text>
                    <Caption>{notif.time}</Caption>
                  </View>
                  <Caption style={styles.notifMessage}>{notif.message}</Caption>
                </View>
              </View>
            </Card>
          ))}
        </View>
      </InteractiveModal>

      {/* MODAL 4: RECENT ACTIVITY DETAIL */}
      {selectedActivity && (
        <InteractiveModal
          visible={activeModal === 'activity_detail'}
          onClose={handleCloseModal}
          title={selectedActivity.title}
          subtitle={`Logged on ${selectedActivity.date}`}
          iconName={selectedActivity.iconName}
        >
          <View style={styles.activityDetailContainer}>
            {/* If photo evidence is attached, show preview */}
            {selectedActivity.photoUri && selectedActivity.photoUri.startsWith('https://') ? (
              <Pressable onPress={() => Linking.openURL(selectedActivity.photoUri!)}>
                <View style={styles.photoEvidenceBox}>
                  <Image
                    source={{ uri: selectedActivity.photoUri }}
                    style={styles.detailPhoto}
                    resizeMode="cover"
                  />
                  <View style={styles.photoBadgeRow}>
                    <Badge label="Photo Evidence Attached" variant="success" />
                  </View>
                  <Caption style={{ textAlign: 'center', marginTop: 4, color: theme.primary }}>
                    Tap to view full size
                  </Caption>
                </View>
              </Pressable>
            ) : (
              <View style={[styles.photoEvidenceBox, { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surfaceElevated }]}>
                <Ionicons name="image-outline" size={40} color={theme.textMuted} />
                <Caption style={{ marginTop: 8, color: theme.textMuted }}>No evidence image</Caption>
              </View>
            )}

            {/* FRAUD INVESTIGATION ALERT BANNER (Feature 6) */}
            {selectedActivity.underInvestigation && (
              <View style={[styles.fraudAlertBox, { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: theme.status.warning }]}>
                <Ionicons name="warning-outline" size={moderateScale(18)} color={theme.status.warning} />
                <View style={{ flex: 1, marginLeft: spacing.xs }}>
                  <Text bold style={{ color: theme.status.warning, fontSize: 13 }}>Under Fraud Investigation</Text>
                  <Caption style={{ color: theme.textSecondary, fontSize: 12 }}>
                    Reason: {selectedActivity.investigationReason || 'Auditor review initiated.'}
                  </Caption>
                </View>
              </View>
            )}

            {/* REVOCATION ALERT BANNER & APPEAL (Feature 6) */}
            {selectedActivity.isRevoked && (
              <View style={[styles.fraudAlertBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: theme.status.error }]}>
                <Ionicons name="alert-circle-outline" size={moderateScale(18)} color={theme.status.error} />
                <View style={{ flex: 1, marginLeft: spacing.xs }}>
                  <Text bold style={{ color: theme.status.error, fontSize: 13 }}>Approval Revoked (Confirmed Fraud)</Text>
                  <Caption style={{ color: theme.textSecondary, fontSize: 12 }}>
                    Reason: {selectedActivity.revocationReason || 'Administrative revocation executed.'}
                  </Caption>
                  {selectedActivity.revocationTxHash ? (
                    <Caption style={{ color: theme.primary, fontSize: 11, marginTop: 2 }}>
                      On-Chain Revocation Tx: {selectedActivity.revocationTxHash.slice(0, 12)}...
                    </Caption>
                  ) : null}
                  <View style={{ marginTop: spacing.xs }}>
                    <Button
                      label="Appeal Revocation"
                      variant="outline"
                      size="sm"
                      style={{ borderColor: theme.status.error }}
                      textStyle={{ color: theme.status.error }}
                      onPress={() => setAppealModalVisible(true)}
                    />
                  </View>
                </View>
              </View>
            )}

            {/* REJECTION REASON FEEDBACK & APPEAL BUTTON (Features 3 & 4) */}
            {selectedActivity.status === 'rejected' && !selectedActivity.isRevoked && (
              <View style={[styles.fraudAlertBox, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.3)' }]}>
                <Ionicons name="close-circle-outline" size={moderateScale(18)} color={theme.status.error} />
                <View style={{ flex: 1, marginLeft: spacing.xs }}>
                  <Text bold style={{ color: theme.status.error, fontSize: 13 }}>Verifier Rejection Feedback</Text>
                  <Caption style={{ color: theme.textSecondary, fontSize: 12 }}>
                    {selectedActivity.verifications && selectedActivity.verifications.length > 0
                      ? selectedActivity.verifications.filter((v) => v.decision === 'REJECTED')[0]?.remarks ||
                        'Did not meet registry verification standards.'
                      : 'Activity rejected by majority auditor review.'}
                  </Caption>
                  <View style={{ marginTop: spacing.xs }}>
                    <Button
                      label="Appeal Decision"
                      variant="outline"
                      size="sm"
                      icon="refresh-outline"
                      onPress={() => setAppealModalVisible(true)}
                    />
                  </View>
                </View>
              </View>
            )}

            <View style={styles.detailRow}>
              <Caption>Category</Caption>
              <Badge label={selectedActivity.categoryLabel} variant="success" />
            </View>

            <View style={styles.detailRow}>
              <Caption>Verification Status</Caption>
              <Badge
                label={
                  selectedActivity.isRevoked
                    ? 'REVOKED (FRAUD)'
                    : selectedActivity.status === 'verified'
                    ? 'VERIFIED'
                    : selectedActivity.status === 'rejected'
                    ? 'REJECTED'
                    : selectedActivity.status === 'in_review'
                    ? 'IN REVIEW'
                    : 'PENDING VERIFICATION'
                }
                variant={
                  selectedActivity.status === 'verified' && !selectedActivity.isRevoked
                    ? 'success'
                    : selectedActivity.status === 'rejected' || selectedActivity.isRevoked
                    ? 'error'
                    : 'warning'
                }
              />
            </View>

            {/* MAJORITY VOTING TALLY (Feature 2) */}
            {selectedActivity.verifications && selectedActivity.verifications.length > 0 && (
              <View style={styles.detailRow}>
                <Caption>Independent Auditor Votes</Caption>
                <Text bold style={{ color: theme.primary, fontSize: 13 }}>
                  {selectedActivity.verifications.filter((v) => v.decision === 'APPROVED').length} Approvals /{' '}
                  {selectedActivity.verifications.filter((v) => v.decision === 'REJECTED').length} Rejections
                </Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <Caption>Carbon Reduction</Caption>
              <Text bold style={{ color: theme.primary }}>
                {selectedActivity.impactValue}
              </Text>
            </View>

            {selectedActivity.points ? (
              <View style={styles.detailRow}>
                <Caption>Green Points</Caption>
                <Text bold>+{selectedActivity.points} PTS</Text>
              </View>
            ) : null}

            {selectedActivity.location ? (
              <View style={styles.detailRow}>
                <Caption>Location</Caption>
                <Text style={{ fontSize: 13 }}>📍 {selectedActivity.location}</Text>
              </View>
            ) : null}

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            {/* BLOCKCHAIN ON-CHAIN RECORD (Milestone 9) */}
            <Caption style={styles.detailDescriptionLabel}>ETHEREUM SEPOLIA LEDGER</Caption>
            <View style={styles.detailRow}>
              <Caption>Blockchain Status</Caption>
              <Badge
                label={
                  selectedActivity.blockchainStatus === 'CONFIRMED'
                    ? 'CONFIRMED ON SEPOLIA'
                    : selectedActivity.blockchainStatus === 'PENDING'
                    ? 'PENDING ANCHORING'
                    : selectedActivity.blockchainStatus === 'FAILED'
                    ? 'ANCHORING FAILED'
                    : 'NOT SUBMITTED'
                }
                variant={
                  selectedActivity.blockchainStatus === 'CONFIRMED'
                    ? 'success'
                    : selectedActivity.blockchainStatus === 'PENDING'
                    ? 'warning'
                    : selectedActivity.blockchainStatus === 'FAILED'
                    ? 'error'
                    : 'neutral'
                }
              />
            </View>

            {selectedActivity.transactionHash ? (
              <>
                <View style={styles.detailRow}>
                  <Caption>Tx Hash</Caption>
                  <Text style={{ fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }}>
                    {selectedActivity.transactionHash.slice(0, 10)}...{selectedActivity.transactionHash.slice(-8)}
                  </Text>
                </View>
                {selectedActivity.blockNumber ? (
                  <View style={styles.detailRow}>
                    <Caption>Block Number</Caption>
                    <Text style={{ fontSize: 12 }}>#{selectedActivity.blockNumber}</Text>
                  </View>
                ) : null}
                <View style={{ marginTop: spacing.xs, marginBottom: spacing.xs }}>
                  <Button
                    label="View on Sepolia Etherscan"
                    variant="outline"
                    size="sm"
                    icon="open-outline"
                    onPress={() => {
                      Linking.openURL(`https://sepolia.etherscan.io/tx/${selectedActivity.transactionHash}`);
                    }}
                  />
                </View>
              </>
            ) : null}

            {selectedActivity.blockchainStatus === 'FAILED' && selectedActivity.blockchainError ? (
              <View style={[styles.blockchainErrorBox, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.3)' }]}>
                <Caption style={{ color: theme.status.error, fontWeight: '600', fontSize: 11 }}>
                  Anchor Note: {selectedActivity.blockchainError}
                </Caption>
              </View>
            ) : null}

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            {/* PERMANENT VERIFICATION & AUDIT TRAIL (Feature 5) */}
            <Caption style={styles.detailDescriptionLabel}>PERMANENT AUDIT HISTORY</Caption>
            {selectedActivity.verifications && selectedActivity.verifications.length > 0 ? (
              <View style={{ gap: spacing.xs, marginVertical: spacing.xs }}>
                {selectedActivity.verifications.map((v, i) => (
                  <View
                    key={v.id || i}
                    style={[
                      styles.auditCard,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                        borderLeftColor: v.decision === 'APPROVED' ? theme.status.success : theme.status.error,
                        borderLeftWidth: 3,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text bold style={{ fontSize: 12, color: v.decision === 'APPROVED' ? theme.status.success : theme.status.error }}>
                        {v.decision}
                      </Text>
                      <Caption style={{ fontSize: 11 }}>
                        {new Date(v.verifiedAt).toLocaleDateString()}
                      </Caption>
                    </View>
                    <Caption style={{ marginTop: 2, color: theme.textSecondary }}>{v.remarks || 'No notes logged.'}</Caption>
                    {v.verifier ? (
                      <Caption style={{ fontSize: 10, color: theme.textMuted, marginTop: 2 }}>
                        Auditor: {v.verifier.name}
                      </Caption>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <Caption style={{ fontStyle: 'italic', marginBottom: spacing.xs }}>
                No verifier audit votes recorded yet.
              </Caption>
            )}

            {/* APPEAL HISTORY (Feature 4 & 5) */}
            {selectedActivity.appeals && selectedActivity.appeals.length > 0 && (
              <>
                <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />
                <Caption style={styles.detailDescriptionLabel}>USER APPEAL HISTORY</Caption>
                <View style={{ gap: spacing.xs, marginVertical: spacing.xs }}>
                  {selectedActivity.appeals.map((app, i) => (
                    <View
                      key={app.id || i}
                      style={[
                        styles.auditCard,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.border,
                          borderLeftColor:
                            app.status === 'ACCEPTED'
                              ? theme.status.success
                              : app.status === 'REJECTED'
                              ? theme.status.error
                              : theme.status.warning,
                          borderLeftWidth: 3,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text bold style={{ fontSize: 12, color: theme.textPrimary }}>
                          Appeal: {app.status}
                        </Text>
                        <Caption style={{ fontSize: 11 }}>{new Date(app.createdAt).toLocaleDateString()}</Caption>
                      </View>
                      <Caption style={{ marginTop: 2, color: theme.textSecondary }}>
                        User statement: "{app.reason}"
                      </Caption>
                      {app.decisionNotes ? (
                        <Caption style={{ marginTop: 2, color: theme.primary, fontWeight: '600' }}>
                          Reviewer verdict: {app.decisionNotes}
                        </Caption>
                      ) : null}
                    </View>
                  ))}
                </View>
              </>
            )}

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            <Caption style={styles.detailDescriptionLabel}>ACTIVITY LOG DESCRIPTION</Caption>
            <Text variant="secondary" style={styles.detailDescriptionText}>
              {selectedActivity.description || 'Verified on-ground ecological contribution.'}
            </Text>
          </View>
        </InteractiveModal>
      )}

      {/* USER APPEAL MODAL (Feature 4) */}
      {appealModalVisible && selectedActivity && (
        <InteractiveModal
          visible={appealModalVisible}
          onClose={() => setAppealModalVisible(false)}
          title={selectedActivity.isRevoked ? 'Appeal Fraud Revocation' : 'Appeal Decision'}
          subtitle={selectedActivity.title}
          iconName="help-circle"
        >
          <View style={styles.modalContent}>
            <Text variant="secondary" style={{ marginBottom: spacing.md }}>
              Explain why you believe this activity decision was in error. Your appeal will be routed to
              independent registry auditors for formal review.
            </Text>

            <Caption style={{ marginBottom: 4, fontWeight: '600' }}>Explanation of Disagreement *</Caption>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                  minHeight: 80,
                  textAlignVertical: 'top',
                },
              ]}
              multiline
              placeholder="e.g. Attached GPS photos show the tree coordinates accurately matching the parcel boundary."
              placeholderTextColor={theme.textMuted}
              value={appealReason}
              onChangeText={setAppealReason}
            />

            <View style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
              <Caption style={{ marginBottom: 4 }}>Additional Evidence URL (Optional)</Caption>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
                placeholder="https://example.com/supplementary-evidence.jpg"
                placeholderTextColor={theme.textMuted}
                value={appealEvidenceUrl}
                onChangeText={setAppealEvidenceUrl}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setAppealModalVisible(false)}
              />
              <Button
                label={isSubmittingAppeal ? 'Submitting...' : 'Submit Appeal'}
                variant="primary"
                style={{ flex: 1 }}
                onPress={handleSubmitAppeal}
              />
            </View>
          </View>
        </InteractiveModal>
      )}
      {/* Universal Web3 Connect Wallet Modal */}
      <ConnectWalletModal />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  dbStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
  },
  dbStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  errorNoticeCard: {
    marginBottom: spacing.sm,
    padding: spacing.sm + 2,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  errorNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorTextCol: {
    flex: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    marginVertical: 0,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.md,
  },
  modalListContainer: {
    gap: spacing.sm,
  },
  achCard: {
    padding: spacing.md,
  },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  achIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  achTextCol: {
    flex: 1,
  },
  achTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  achTitle: {
    fontSize: 14,
  },
  campCard: {
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  campHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  campTitleGroup: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  campTitle: {
    fontSize: 14,
  },
  campFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  notifCard: {
    padding: spacing.md,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notifIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  notifTextCol: {
    flex: 1,
  },
  notifHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  notifTitle: {
    fontSize: 13,
  },
  notifMessage: {
    fontSize: 12,
    lineHeight: 16,
  },
  activityDetailContainer: {
    gap: spacing.sm,
  },
  photoEvidenceBox: {
    borderRadius: radius.md,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  detailPhoto: {
    width: '100%',
    height: 180,
  },
  photoBadgeRow: {
    padding: spacing.xs + 2,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  blockchainErrorBox: {
    padding: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  detailDescriptionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  detailDescriptionText: {
    fontSize: 13,
    lineHeight: 19,
  },
  fraudAlertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginVertical: spacing.xs,
  },
  auditCard: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  modalContent: {
    paddingVertical: spacing.xs,
  },
  textInput: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    fontSize: 13,
  },
  navGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  navTile: {
    width: '30%',
    minWidth: 100,
    flexGrow: 1,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTileIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  navTileTitle: {
    fontSize: 12,
    textAlign: 'center',
  },
  navTileSubtitle: {
    fontSize: 10,
    textAlign: 'center',
    opacity: 0.7,
  },
});
