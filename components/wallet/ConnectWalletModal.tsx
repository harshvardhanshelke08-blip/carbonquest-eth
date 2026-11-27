/**
 * CarbonQuest Universal Cross-Device Connect Wallet Modal
 * Supports:
 * - Desktop injected extensions (MetaMask, Coinbase, Brave, Phantom, Browser)
 * - Mobile deep-linking (MetaMask Mobile, Coinbase Mobile)
 * - Cross-device mobile QR Code scanning
 * - Instant Sepolia Demo testnet wallet
 * - Connected state: Address, Sepolia Network Badge, Network Switcher, Copy, Etherscan Link, Disconnect
 */

import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useWallet } from '@/hooks/useWallet';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Heading, Text, Caption } from '@/components/common/Typography';
import { spacing, radius, iconSizes } from '@/constants/spacing';
import {
  WalletOption,
  generateAppQrCode,
  getCurrentAppUrl,
} from '@/services/walletProvider';

export const ConnectWalletModal: React.FC = () => {
  const { theme } = useTheme();
  const { isTablet, contentMaxWidth, moderateScale } = useResponsive();
  const {
    walletAddress,
    status,
    isSepolia,
    isVerifiedOnBackend,
    activeWalletName,
    isModalOpen,
    closeConnectModal,
    availableWallets,
    connectWallet,
    connectDemoWallet,
    disconnectWallet,
    switchNetworkToSepolia,
    copyAddress,
    errorMessage,
    clearError,
  } = useWallet();

  const [activeTab, setActiveTab] = useState<'WALLETS' | 'QR'>('WALLETS');
  const qrBase64 = generateAppQrCode(4);
  const isConnected = status === 'CONNECTED' && !!walletAddress;
  const isConnecting = status === 'CONNECTING' || status === 'SIGNING';

  return (
    <Modal
      visible={isModalOpen}
      transparent
      animationType="fade"
      onRequestClose={closeConnectModal}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={closeConnectModal} />
        <Card
          style={StyleSheet.flatten([
            styles.modalCard,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              maxWidth: contentMaxWidth,
            },
          ])}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleGroup}>
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: isConnected ? 'rgba(74, 222, 128, 0.15)' : 'rgba(246, 133, 27, 0.15)' },
                ]}
              >
                <Ionicons
                  name={isConnected ? 'shield-checkmark' : 'wallet-outline'}
                  size={moderateScale(20)}
                  color={isConnected ? theme.status.success : '#F6851B'}
                />
              </View>
              <View>
                <Heading level={3}>
                  {isConnected ? 'Connected Web3 Wallet' : 'Connect Ethereum Wallet'}
                </Heading>
                <Caption>
                  {isConnected
                    ? `${activeWalletName || 'EVM Wallet'} · Ethereum Sepolia`
                    : 'Choose your preferred wallet to authenticate on Sepolia'}
                </Caption>
              </View>
            </View>

            <Pressable
              onPress={closeConnectModal}
              hitSlop={8}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: theme.surface, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="close" size={moderateScale(18)} color={theme.textSecondary} />
            </Pressable>
          </View>

          {/* Error Banner */}
          {errorMessage && (
            <View style={[styles.errorBox, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: theme.status.error }]}>
              <Ionicons name="alert-circle" size={18} color={theme.status.error} style={{ marginRight: 6 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.status.error, fontSize: 13 }}>{errorMessage}</Text>
              </View>
              <Pressable onPress={clearError}>
                <Ionicons name="close" size={16} color={theme.status.error} />
              </Pressable>
            </View>
          )}

          <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
            {isConnected ? (
              /* ================= CONNECTED VIEW ================= */
              <View style={styles.connectedSection}>
                {/* Status Badges */}
                <View style={styles.badgesRow}>
                  <Badge
                    label={isSepolia ? 'Sepolia Testnet (11155111)' : 'Wrong Network'}
                    variant={isSepolia ? 'eth' : 'warning'}
                  />
                  <Badge
                    label={isVerifiedOnBackend ? 'Cryptographically Verified' : 'Unverified Signature'}
                    variant={isVerifiedOnBackend ? 'success' : 'neutral'}
                  />
                </View>

                {/* Address Card */}
                <View style={[styles.addressBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <View style={styles.addressHeader}>
                    <Text bold style={{ fontSize: 13, color: theme.textSecondary }}>ACCOUNT ADDRESS</Text>
                    <Pressable
                      onPress={copyAddress}
                      style={({ pressed }) => [styles.copyBtn, { opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Ionicons name="copy-outline" size={14} color={theme.primary} />
                      <Text style={{ fontSize: 12, color: theme.primary, marginLeft: 4, fontWeight: '600' }}>Copy</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.monoAddress}>{walletAddress}</Text>
                </View>

                {/* Network Switching Warning if Wrong Network */}
                {!isSepolia && (
                  <View style={[styles.warningBox, { backgroundColor: 'rgba(234, 179, 8, 0.1)', borderColor: theme.status.warning }]}>
                    <Ionicons name="warning-outline" size={20} color={theme.status.warning} style={{ marginRight: 8 }} />
                    <View style={{ flex: 1 }}>
                      <Text bold style={{ color: theme.status.warning, fontSize: 13 }}>Switch Network Required</Text>
                      <Caption style={{ marginTop: 2 }}>
                        CarbonQuest operates on Ethereum Sepolia (11155111). Switch networks to record activities on-chain.
                      </Caption>
                      <Button
                        label="Switch Network to Sepolia"
                        size="sm"
                        variant="primary"
                        style={{ marginTop: 8 }}
                        onPress={switchNetworkToSepolia}
                      />
                    </View>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.connectedActions}>
                  <Button
                    label="View on Etherscan"
                    variant="outline"
                    size="sm"
                    fullWidth
                    icon={<Ionicons name="open-outline" size={16} color={theme.textPrimary} />}
                    onPress={() => Linking.openURL(`https://sepolia.etherscan.io/address/${walletAddress}`)}
                  />
                  <Button
                    label="Disconnect Wallet"
                    variant="outline"
                    size="sm"
                    fullWidth
                    style={{ marginTop: spacing.xs, borderColor: theme.status.error }}
                    icon={<Ionicons name="log-out-outline" size={16} color={theme.status.error} />}
                    onPress={disconnectWallet}
                  />
                </View>
              </View>
            ) : (
              /* ================= WALLET SELECTION VIEW ================= */
              <View>
                {/* Segmented Control */}
                <View style={[styles.tabBar, { backgroundColor: theme.surface }]}>
                  <Pressable
                    onPress={() => setActiveTab('WALLETS')}
                    style={[
                      styles.tabItem,
                      activeTab === 'WALLETS' && { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                    ]}
                  >
                    <Ionicons
                      name="wallet-outline"
                      size={14}
                      color={activeTab === 'WALLETS' ? theme.primary : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.tabText,
                        { color: activeTab === 'WALLETS' ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      Available Wallets
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setActiveTab('QR')}
                    style={[
                      styles.tabItem,
                      activeTab === 'QR' && { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                    ]}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={14}
                      color={activeTab === 'QR' ? theme.primary : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.tabText,
                        { color: activeTab === 'QR' ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      Mobile QR / Link
                    </Text>
                  </Pressable>
                </View>

                {activeTab === 'WALLETS' ? (
                  <View style={styles.walletsList}>
                    {availableWallets.map((wallet) => (
                      <Pressable
                        key={wallet.id}
                        disabled={isConnecting}
                        onPress={() => connectWallet(wallet)}
                        style={({ pressed }) => [
                          styles.walletOptionCard,
                          {
                            backgroundColor: theme.surface,
                            borderColor: wallet.isDetected ? theme.primary : theme.border,
                            opacity: pressed || isConnecting ? 0.7 : 1,
                          },
                        ]}
                      >
                        <View style={styles.walletOptionLeft}>
                          <View
                            style={[
                              styles.walletIconCircle,
                              {
                                backgroundColor:
                                  wallet.type === 'demo'
                                    ? 'rgba(74, 222, 128, 0.15)'
                                    : wallet.type === 'deeplink'
                                    ? 'rgba(59, 130, 246, 0.15)'
                                    : 'rgba(246, 133, 27, 0.15)',
                              },
                            ]}
                          >
                            <Ionicons
                              name={
                                wallet.type === 'demo'
                                  ? 'shield-checkmark'
                                  : wallet.type === 'deeplink'
                                  ? 'phone-portrait-outline'
                                  : 'wallet-outline'
                              }
                              size={moderateScale(18)}
                              color={
                                wallet.type === 'demo'
                                  ? theme.status.success
                                  : wallet.type === 'deeplink'
                                  ? '#3B82F6'
                                  : '#F6851B'
                              }
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <Text bold style={{ fontSize: 14 }}>{wallet.name}</Text>
                              {wallet.isDetected && wallet.type === 'injected' && (
                                <View style={[styles.detectedPill, { backgroundColor: 'rgba(74, 222, 128, 0.15)' }]}>
                                  <Text style={styles.detectedPillText}>DETECTED</Text>
                                </View>
                              )}
                              {wallet.type === 'demo' && (
                                <View style={[styles.detectedPill, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
                                  <Text style={[styles.detectedPillText, { color: '#3B82F6' }]}>1-CLICK</Text>
                                </View>
                              )}
                            </View>
                            <Caption style={{ marginTop: 2 }}>{wallet.subtitle}</Caption>
                          </View>
                        </View>

                        <Ionicons
                          name="chevron-forward"
                          size={moderateScale(16)}
                          color={theme.textMuted}
                        />
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  /* ================= QR CODE TAB ================= */
                  <View style={styles.qrSection}>
                    <Caption style={{ textAlign: 'center', marginBottom: spacing.sm }}>
                      Scan this QR code with your phone camera or mobile wallet to open CarbonQuest on your device:
                    </Caption>
                    {qrBase64 ? (
                      <View style={[styles.qrContainer, { backgroundColor: '#FFFFFF', borderColor: theme.border }]}>
                        <Image
                          source={{ uri: qrBase64 }}
                          style={{ width: 180, height: 180 }}
                          resizeMode="contain"
                        />
                      </View>
                    ) : null}
                    <Text
                      style={[styles.monoUrl, { backgroundColor: theme.surface, borderColor: theme.border }]}
                      numberOfLines={1}
                    >
                      {getCurrentAppUrl()}
                    </Text>
                    <Button
                      label="Copy App Link"
                      variant="outline"
                      size="sm"
                      icon={<Ionicons name="copy-outline" size={14} color={theme.textPrimary} />}
                      onPress={async () => {
                        const url = getCurrentAppUrl();
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          await navigator.clipboard.writeText(url);
                        }
                        Alert.alert('Link Copied', url);
                      }}
                    />
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Footer Status */}
          <View style={[styles.footerRow, { borderTopColor: theme.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isConnected ? theme.status.success : theme.textMuted },
                ]}
              />
              <Caption style={{ marginLeft: 6 }}>
                Status: {status === 'CONNECTING' ? 'Connecting...' : status === 'SIGNING' ? 'Awaiting Signature...' : status}
              </Caption>
            </View>
            <Caption>EVM Sepolia (0xaa36a7)</Caption>
          </View>
        </Card>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalCard: {
    width: '100%',
    maxHeight: '90%',
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  bodyScroll: {
    maxHeight: 420,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: radius.md,
    padding: 3,
    marginBottom: spacing.sm,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: radius.sm,
    gap: 6,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  walletsList: {
    gap: spacing.xs,
  },
  walletOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  walletOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  walletIconCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  detectedPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    marginLeft: 6,
  },
  detectedPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#22C55E',
  },
  qrSection: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  qrContainer: {
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  monoUrl: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 11,
    padding: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    maxWidth: '100%',
    marginBottom: spacing.sm,
  },
  connectedSection: {
    paddingVertical: spacing.xs,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  addressBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  addressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monoAddress: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  warningBox: {
    flexDirection: 'row',
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  connectedActions: {
    marginTop: spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
    borderTopWidth: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
});
