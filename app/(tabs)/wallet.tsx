/**
 * CarbonQuest Ethereum & Web3 Integration Screen
 * Milestone 9 & 10 - Live Ethereum Sepolia Contract & MetaMask Wallet Integration
 */

import React from 'react';
import { View, StyleSheet, Linking, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { useWallet } from '@/hooks/useWallet';
import {
  ScreenContainer,
  Header,
  Card,
  Badge,
  Heading,
  Text,
  Caption,
  Button,
  ConnectWalletModal,
} from '@/components';
import { spacing, radius, iconSizes } from '@/constants/spacing';

const SEPOLIA_CONTRACT_ADDRESS = '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18';
const SEPOLIA_CHAIN_ID = 11155111;
const CONTRACT_ADMIN_ADDRESS = '0x21645a744D4cdacE2946B6047c2Acf2bd216313b';
const BACKEND_SIGNER_ADDRESS = '0xa32322597d3c2799df48c194077aC1C393323Dfc';
const ETHERSCAN_CONTRACT_URL = `https://sepolia.etherscan.io/address/${SEPOLIA_CONTRACT_ADDRESS}`;

export default function WalletScreen() {
  const { theme } = useTheme();
  const { moderateScale } = useResponsive();
  const {
    walletAddress,
    status,
    isSepolia,
    isVerifiedOnBackend,
    activeWalletName,
    hasInjectedProvider,
    openConnectModal,
    connectWallet,
    connectDemoWallet,
    disconnectWallet,
    switchNetworkToSepolia,
    openInMetaMaskBrowser,
    copyAddress,
  } = useWallet();

  const handleOpenEtherscan = () => {
    Linking.openURL(ETHERSCAN_CONTRACT_URL);
  };

  return (
    <ScreenContainer scrollable={true}>
      <Header
        title="Web3 Ledger"
        subtitle="Ethereum Sepolia Integration"
        badgeLabel="Sepolia Testnet"
        badgeVariant="eth"
      />

      {/* 1. User Connected Wallet Card */}
      <Card style={styles.userWalletCard}>
        <View style={styles.walletHeaderRow}>
          <View style={styles.walletTitleGroup}>
            <Ionicons name="wallet" size={moderateScale(20)} color="#F6851B" />
            <Heading level={3} style={{ marginLeft: 8 }}>
              {status === 'CONNECTED' ? (activeWalletName || 'Connected Wallet') : 'Web3 Decentralized Identity'}
            </Heading>
          </View>
          <Badge
            label={
              status === 'CONNECTED'
                ? 'Connected'
                : status === 'CONNECTING' || status === 'SIGNING'
                ? 'Connecting...'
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

        {status === 'CONNECTED' && walletAddress ? (
          <View style={{ marginTop: spacing.sm }}>
            <View style={styles.row}>
              <Caption>Address</Caption>
              <Pressable onPress={copyAddress} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.monoText}>{walletAddress}</Text>
                <Ionicons name="copy-outline" size={14} color={theme.primary} style={{ marginLeft: 6 }} />
              </Pressable>
            </View>
            <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />
            <View style={styles.walletMetaRow}>
              <Badge label="Sepolia (11155111)" variant="eth" />
              <Badge
                label={isVerifiedOnBackend ? 'Signature Verified' : 'Unverified'}
                variant={isVerifiedOnBackend ? 'success' : 'warning'}
              />
              <Button
                label="Manage"
                size="sm"
                variant="outline"
                onPress={openConnectModal}
              />
              <Button
                label="Disconnect"
                size="sm"
                variant="outline"
                onPress={disconnectWallet}
              />
            </View>
          </View>
        ) : status === 'WRONG_NETWORK' ? (
          <View style={{ marginTop: spacing.sm }}>
            <Caption style={{ color: theme.status.warning, marginBottom: 8 }}>
              Connected to unsupported network. Switch to Sepolia to continue.
            </Caption>
            <Button
              label="Switch Network to Sepolia"
              size="sm"
              variant="primary"
              onPress={switchNetworkToSepolia}
            />
          </View>
        ) : (
          <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
            <Caption style={{ marginBottom: spacing.xs }}>
              Connect your decentralized wallet (MetaMask, Coinbase, Injected, or Mobile) to anchor your environmental identity on Sepolia.
            </Caption>
            <Button
              label="Select & Connect Wallet"
              size="sm"
              variant="primary"
              onPress={openConnectModal}
              icon={<Ionicons name="link-outline" size={moderateScale(16)} color={theme.textInverse} />}
            />
            {(!hasInjectedProvider || Platform.OS !== 'web') && (
              <Button
                label="Open in MetaMask Mobile App"
                size="sm"
                variant="outline"
                onPress={openInMetaMaskBrowser}
                icon={<Ionicons name="open-outline" size={moderateScale(16)} color="#F6851B" />}
              />
            )}
            <Button
              label="Connect Verified Demo Wallet (1-Click)"
              size="sm"
              variant="outline"
              disabled={status === 'CONNECTING' || status === 'SIGNING'}
              onPress={connectDemoWallet}
              icon={<Ionicons name="shield-checkmark-outline" size={moderateScale(16)} color={theme.primary} />}
            />
          </View>
        )}
      </Card>

      {/* Connect Wallet Universal Modal */}
      <ConnectWalletModal />

      {/* 2. Main Contract Card */}
      <Card style={styles.contractCard}>
        <View
          style={[
            styles.iconWrapper,
            { backgroundColor: 'rgba(98, 126, 234, 0.15)' },
          ]}
        >
          <Ionicons name="cube-outline" size={moderateScale(32)} color="#8299F8" />
        </View>

        <Heading level={2} style={styles.title} align="center">
          CarbonQuestRegistry
        </Heading>

        <Text variant="secondary" align="center" style={styles.description}>
          Every approved environmental activity is immutably anchored on the Ethereum Sepolia
          testnet using cryptographic Keccak-256 evidence hashing.
        </Text>

        <View style={styles.badgeRow}>
          <Badge label="Deployed" variant="success" />
          <Badge label="Sepolia (11155111)" variant="eth" />
          <Badge label="OpenZeppelin AccessControl" variant="neutral" />
        </View>
      </Card>

      {/* 3. Three-Tier Wallet Security Separation */}
      <Card style={styles.detailsCard}>
        <Heading level={3} style={{ marginBottom: spacing.xs }}>
          Wallet Architecture & Role Separation
        </Heading>
        <Caption style={{ marginBottom: spacing.md }}>
          CarbonQuest strictly isolates user identity from on-chain audit signing:
        </Caption>

        <View style={styles.roleBox}>
          <View style={styles.roleHeader}>
            <Ionicons name="shield" size={moderateScale(16)} color={theme.status.info} />
            <Text bold style={{ marginLeft: 6 }}>1. Administrator Wallet (Deployer)</Text>
          </View>
          <Text style={styles.monoSubtext}>{CONTRACT_ADMIN_ADDRESS}</Text>
          <Caption>Holds DEFAULT_ADMIN_ROLE. Authorizes/revokes verifiers and enforces compliance.</Caption>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

        <View style={styles.roleBox}>
          <View style={styles.roleHeader}>
            <Ionicons name="server" size={moderateScale(16)} color={theme.primary} />
            <Text bold style={{ marginLeft: 6 }}>2. Dedicated Backend Signer</Text>
          </View>
          <Text style={styles.monoSubtext}>{BACKEND_SIGNER_ADDRESS}</Text>
          <Caption>Server-side signer with VERIFIER_ROLE. Submits approved green activities on-chain.</Caption>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.borderLight }]} />

        <View style={styles.roleBox}>
          <View style={styles.roleHeader}>
            <Ionicons name="person" size={moderateScale(16)} color="#F6851B" />
            <Text bold style={{ marginLeft: 6 }}>3. User-Connected MetaMask Wallet</Text>
          </View>
          <Text style={styles.monoSubtext}>{walletAddress || 'Not Connected'}</Text>
          <Caption>Non-custodial user wallet. Verified via signed nonce challenge. Never receives signer keys.</Caption>
        </View>

        <View style={{ marginTop: spacing.md }}>
          <Button
            label="View Contract on Etherscan"
            variant="outline"
            fullWidth
            onPress={handleOpenEtherscan}
            icon={
              <Ionicons
                name="open-outline"
                size={moderateScale(16)}
                color={theme.primary}
              />
            }
          />
        </View>
      </Card>

      {/* 4. Trust & Cryptography */}
      <Card style={styles.detailsCard}>
        <Heading level={3} style={{ marginBottom: spacing.xs }}>
          Decentralized Trust Model
        </Heading>
        <Caption style={{ marginBottom: spacing.md }}>
          How CarbonQuest ensures environmental records cannot be tampered with:
        </Caption>

        <View style={styles.featureItem}>
          <Ionicons
            name="finger-print-outline"
            size={moderateScale(20)}
            color={theme.primary}
            style={styles.featureIcon}
          />
          <View style={styles.featureText}>
            <Text bold>Binary Evidence Hashes</Text>
            <Caption>
              Evidence photos are hashed directly on raw binary bytes before anchoring.
              Local file paths are never treated as public hashes.
            </Caption>
          </View>
        </View>

        <View style={styles.featureItem}>
          <Ionicons
            name="shield-checkmark-outline"
            size={moderateScale(20)}
            color={theme.status.info}
            style={styles.featureIcon}
          />
          <View style={styles.featureText}>
            <Text bold>Two-Phase Audit Separation</Text>
            <Caption>
              Database approval persists atomically in PostgreSQL while blockchain anchoring runs
              independently with automatic retry and idempotency.
            </Caption>
          </View>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  userWalletCard: {
    marginTop: spacing.md,
    padding: spacing.md,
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
  walletMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  contractCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  detailsCard: {
    marginTop: spacing.md,
    padding: spacing.md,
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    marginBottom: spacing.xs,
  },
  description: {
    maxWidth: 380,
    marginBottom: spacing.md,
    lineHeight: 20,
    fontSize: 13,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'column',
    gap: 4,
    paddingVertical: 2,
  },
  monoText: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#8299F8',
  },
  monoSubtext: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#8299F8',
    marginVertical: 2,
  },
  roleBox: {
    paddingVertical: 4,
  },
  roleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  featureIcon: {
    marginRight: spacing.sm,
    marginTop: 2,
  },
  featureText: {
    flex: 1,
  },
});
