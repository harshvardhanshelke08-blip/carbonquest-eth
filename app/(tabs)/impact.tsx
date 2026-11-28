/**
 * CarbonQuest Activity History & Impact Verification Screen
 * Milestone 10 - Full Activity History, Filtering, and Blockchain Verification Details
 */

import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Image,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useActivities } from '@/hooks/useActivities';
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
import { RecentActivityItem } from '@/components/dashboard/RecentActivityItem';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import { DashboardActivity } from '@/types/dashboard';

type FilterTab = 'ALL' | 'VERIFIED' | 'PENDING' | 'REJECTED' | 'ON_CHAIN';

export default function ImpactScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const router = useRouter();
  const { activities, isLoading, refreshActivities } = useActivities();

  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [selectedActivity, setSelectedActivity] = useState<DashboardActivity | null>(null);

  // Filtered activities
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (activeTab === 'VERIFIED') return act.status === 'verified';
      if (activeTab === 'PENDING') return act.status === 'pending' || act.status === 'in_review';
      if (activeTab === 'REJECTED') return act.status === 'rejected';
      if (activeTab === 'ON_CHAIN') return act.blockchainStatus === 'CONFIRMED';
      return true;
    });
  }, [activities, activeTab]);

  // Aggregate statistics
  const verifiedCount = activities.filter((a) => a.status === 'verified').length;
  const onChainCount = activities.filter((a) => a.blockchainStatus === 'CONFIRMED').length;
  const pendingCount = activities.filter((a) => a.status === 'pending' || a.status === 'in_review').length;

  return (
    <ScreenContainer scrollable={true}>
      <Header
        title="Activity History"
        subtitle="Verifiable Impact Ledger"
        badgeLabel={`${activities.length} Total`}
        badgeVariant="success"
      />

      {/* 1. Impact Metrics Overview Card */}
      <Card style={styles.metricsCard}>
        <View style={styles.metricsGrid}>
          <View style={styles.metricItem}>
            <Text bold style={[styles.metricValue, { color: theme.primary }]}>
              {verifiedCount}
            </Text>
            <Caption style={styles.metricLabel}>Verified Actions</Caption>
          </View>

          <View style={[styles.verticalDivider, { backgroundColor: theme.borderLight }]} />

          <View style={styles.metricItem}>
            <Text bold style={[styles.metricValue, { color: theme.status.warning }]}>
              {pendingCount}
            </Text>
            <Caption style={styles.metricLabel}>Pending Audit</Caption>
          </View>

          <View style={[styles.verticalDivider, { backgroundColor: theme.borderLight }]} />

          <View style={styles.metricItem}>
            <Text bold style={[styles.metricValue, { color: '#8299F8' }]}>
              {onChainCount}
            </Text>
            <Caption style={styles.metricLabel}>On-Chain Anchored</Caption>
          </View>
        </View>
      </Card>

      {/* 2. Filter Tabs */}
      <View style={styles.tabsRow}>
        {(
          [
            { key: 'ALL', label: 'All' },
            { key: 'VERIFIED', label: 'Approved' },
            { key: 'PENDING', label: 'Pending' },
            { key: 'REJECTED', label: 'Rejected' },
            { key: 'ON_CHAIN', label: '⚡ On-Chain' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.tabPill,
                {
                  backgroundColor: isActive ? theme.primary : theme.surfaceElevated,
                  borderColor: isActive ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: isActive ? theme.textInverse : theme.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 3. Activities List */}
      <View style={styles.listSection}>
        {isLoading && activities.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Caption style={{ marginTop: spacing.sm }}>Loading activity history...</Caption>
          </View>
        ) : filteredActivities.length === 0 ? (
          <Card variant="outlined" style={styles.emptyCard}>
            <Ionicons
              name="leaf-outline"
              size={moderateScale(40)}
              color={theme.primary}
              style={{ alignSelf: 'center', marginBottom: spacing.sm }}
            />
            <Heading level={3} align="center">
              No Activities Found
            </Heading>
            <Caption align="center" style={{ marginBottom: spacing.md }}>
              {activeTab === 'ON_CHAIN'
                ? 'No activities have confirmed Ethereum Sepolia transactions yet.'
                : activeTab === 'PENDING'
                ? 'You have no activities currently awaiting verification.'
                : 'No activities match the selected filter.'}
            </Caption>
            <Button
              label="Submit Green Activity"
              variant="primary"
              size="sm"
              onPress={() => router.push('/submit-activity')}
            />
          </Card>
        ) : (
          filteredActivities.map((act) => (
            <RecentActivityItem
              key={act.id}
              activity={act}
              onPress={(selected) => setSelectedActivity(selected)}
            />
          ))
        )}
      </View>

      {/* 4. Complete Activity Details Modal */}
      {selectedActivity && (
        <InteractiveModal
          visible={!!selectedActivity}
          onClose={() => setSelectedActivity(null)}
          title={selectedActivity.title}
          subtitle={`Logged on ${selectedActivity.date}`}
          iconName={selectedActivity.iconName}
        >
          <View style={styles.modalContent}>
            {/* Photo Evidence Preview */}
            {selectedActivity.photoUri && selectedActivity.photoUri.startsWith('https://') ? (
              <Pressable onPress={() => Linking.openURL(selectedActivity.photoUri!)}>
                <View style={styles.photoContainer}>
                  <Image
                    source={{ uri: selectedActivity.photoUri }}
                    style={styles.modalPhoto}
                    resizeMode="cover"
                  />
                  <View style={styles.photoBadgeRow}>
                    <Badge label="Cloud Photo Evidence" variant="neutral" />
                  </View>
                  <Caption style={{ textAlign: 'center', marginTop: 4, color: theme.primary }}>
                    Tap to view full size
                  </Caption>
                </View>
              </Pressable>
            ) : (
              <View style={[styles.photoContainer, { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surfaceElevated }]}>
                <Ionicons name="image-outline" size={40} color={theme.textMuted} />
                <Caption style={{ marginTop: 8, color: theme.textMuted }}>No evidence image</Caption>
              </View>
            )}

            {/* Field Rows */}
            <View style={styles.modalFieldRow}>
              <Caption>Category</Caption>
              <Badge label={selectedActivity.categoryLabel} variant="success" />
            </View>

            <View style={styles.modalFieldRow}>
              <Caption>Database Audit Status</Caption>
              <Badge
                label={
                  selectedActivity.status === 'verified'
                    ? 'APPROVED'
                    : selectedActivity.status === 'rejected'
                    ? 'REJECTED'
                    : 'PENDING VERIFICATION'
                }
                variant={
                  selectedActivity.status === 'verified'
                    ? 'success'
                    : selectedActivity.status === 'rejected'
                    ? 'error'
                    : 'warning'
                }
              />
            </View>

            <View style={styles.modalFieldRow}>
              <Caption>Estimated Carbon Avoidance</Caption>
              <Text bold style={{ color: theme.primary }}>
                {selectedActivity.impactValue}
              </Text>
            </View>

            {selectedActivity.location ? (
              <View style={styles.modalFieldRow}>
                <Caption>Location</Caption>
                <Text style={{ fontSize: 13 }}>📍 {selectedActivity.location}</Text>
              </View>
            ) : null}

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            {/* Blockchain On-Chain Details */}
            <Caption style={styles.sectionHeaderCaption}>ETHEREUM SEPOLIA LEDGER</Caption>
            <View style={styles.modalFieldRow}>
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
                <View style={styles.modalFieldRow}>
                  <Caption>Tx Hash</Caption>
                  <Text style={styles.monoHashText}>
                    {selectedActivity.transactionHash.slice(0, 12)}...{selectedActivity.transactionHash.slice(-8)}
                  </Text>
                </View>

                {selectedActivity.blockNumber ? (
                  <View style={styles.modalFieldRow}>
                    <Caption>Block Height</Caption>
                    <Text bold>#{selectedActivity.blockNumber}</Text>
                  </View>
                ) : null}

                <View style={{ marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  <Button
                    label="View on Sepolia Etherscan"
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      Linking.openURL(`https://sepolia.etherscan.io/tx/${selectedActivity.transactionHash}`);
                    }}
                    icon={<Ionicons name="open-outline" size={moderateScale(14)} color={theme.primary} />}
                  />
                </View>
              </>
            ) : null}

            {selectedActivity.blockchainStatus === 'FAILED' && selectedActivity.blockchainError ? (
              <View style={styles.errorBox}>
                <Caption style={{ color: theme.status.error, fontWeight: '600', fontSize: 11 }}>
                  Note: {selectedActivity.blockchainError}
                </Caption>
              </View>
            ) : null}

            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

            <Caption style={styles.sectionHeaderCaption}>DESCRIPTION LOG</Caption>
            <Text variant="secondary" style={styles.descText}>
              {selectedActivity.description}
            </Text>
          </View>
        </InteractiveModal>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  metricsCard: {
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  metricsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  metricItem: {
    alignItems: 'center',
    flex: 1,
  },
  metricValue: {
    fontSize: 22,
    marginBottom: 2,
  },
  metricLabel: {
    fontWeight: '700',
    fontSize: 10,
  },
  verticalDivider: {
    width: 1,
    height: 36,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  tabPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
  },
  listSection: {
    marginBottom: spacing.xl,
  },
  loadingBox: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyCard: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
  },
  modalContent: {
    gap: spacing.xs,
  },
  photoContainer: {
    height: 160,
    borderRadius: radius.md,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: spacing.sm,
  },
  modalPhoto: {
    width: '100%',
    height: '100%',
  },
  photoBadgeRow: {
    position: 'absolute',
    bottom: 8,
    left: 8,
  },
  modalFieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.sm,
  },
  sectionHeaderCaption: {
    fontWeight: '700',
    fontSize: 11,
    marginBottom: 2,
  },
  monoHashText: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    marginVertical: 4,
  },
  descText: {
    fontSize: 13,
    lineHeight: 19,
  },
});
