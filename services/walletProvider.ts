/**
 * CarbonQuest Universal Cross-Device Wallet Provider Architecture
 * Supports:
 * - Desktop: Injected wallets via EIP-6963 & legacy EIP-1193 (MetaMask, Coinbase, Brave, Phantom, Rabby)
 * - Mobile: MetaMask Mobile deep linking, Coinbase Mobile, Universal browser linking
 * - Universal: Verified Sepolia Demo Wallet for instant cross-device evaluation
 * - QR Code generation for mobile wallet scanning
 */

import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import qrcode from 'qrcode-generator';

export const SEPOLIA_CHAIN_ID_DECIMAL = 11155111;
export const SEPOLIA_CHAIN_ID_HEX = '0xaa36a7';
export const SEPOLIA_RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com';
export const SEPOLIA_CONTRACT_ADDRESS = '0xA7Aea333BE136163871DD2c98a0fA15e767Eea18';

export interface WalletOption {
  id: string;
  name: string;
  subtitle: string;
  type: 'injected' | 'deeplink' | 'demo' | 'qr';
  icon: string;
  isDetected: boolean;
  provider?: any;
  actionText: string;
}

export interface EIP6963ProviderDetail {
  info: {
    uuid: string;
    name: string;
    icon: string;
    rdns: string;
  };
  provider: any;
}

let discoveredEIP6963Providers: EIP6963ProviderDetail[] = [];
let eip6963Initialized = false;

/**
 * Initializes EIP-6963 Multi-Injected Provider Discovery on Web
 */
export function initEIP6963Discovery(onUpdate?: () => void) {
  if (typeof window === 'undefined' || Platform.OS !== 'web' || eip6963Initialized) {
    return;
  }

  eip6963Initialized = true;

  window.addEventListener('eip6963:announceProvider', (event: any) => {
    const detail = event.detail as EIP6963ProviderDetail;
    if (detail && detail.info && detail.provider) {
      const exists = discoveredEIP6963Providers.some((p) => p.info.uuid === detail.info.uuid);
      if (!exists) {
        discoveredEIP6963Providers.push(detail);
        if (onUpdate) onUpdate();
      }
    }
  });

  try {
    window.dispatchEvent(new Event('eip6963:requestProvider'));
  } catch {
    // Window dispatch not supported in some constrained environments
  }
}

/**
 * Returns the current application web URL
 */
export function getCurrentAppUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    return window.location.href;
  }
  return 'https://carbonquest.eco';
}

/**
 * Generates MetaMask Mobile Deep Link
 * Form: https://metamask.app.link/dapp/<hostname-and-path>
 */
export function getMetaMaskMobileLink(): string {
  const currentUrl = getCurrentAppUrl();
  const stripped = currentUrl.replace(/^https?:\/\//, '');
  return `https://metamask.app.link/dapp/${stripped}`;
}

/**
 * Generates Coinbase Wallet Mobile Deep Link
 */
export function getCoinbaseMobileLink(): string {
  const currentUrl = getCurrentAppUrl();
  return `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(currentUrl)}`;
}

/**
 * Generates a Base64 QR Code image for the universal app URL
 */
export function generateAppQrCode(size: number = 4): string {
  try {
    const url = getCurrentAppUrl();
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return qr.createDataURL(size, 8);
  } catch (err) {
    console.warn('[walletProvider] QR Generation error:', err);
    return '';
  }
}

/**
 * Checks legacy window.ethereum providers
 */
function getLegacyInjectedProviders(): { name: string; provider: any; id: string }[] {
  if (typeof window === 'undefined' || Platform.OS !== 'web') return [];

  const results: { name: string; provider: any; id: string }[] = [];
  const rawEth = (window as any).ethereum;

  if (!rawEth) {
    // Check other common injected globals
    if ((window as any).coinbaseWalletExtension) {
      results.push({
        id: 'coinbase',
        name: 'Coinbase Wallet',
        provider: (window as any).coinbaseWalletExtension,
      });
    }
    return results;
  }

  // Multi-provider array (e.g. MetaMask + Coinbase + Brave installed together)
  if (Array.isArray(rawEth.providers)) {
    for (const p of rawEth.providers) {
      if (p.isMetaMask && !p.isBraveWallet) {
        results.push({ id: 'metamask', name: 'MetaMask', provider: p });
      } else if (p.isCoinbaseWallet) {
        results.push({ id: 'coinbase', name: 'Coinbase Wallet', provider: p });
      } else if (p.isBraveWallet) {
        results.push({ id: 'brave', name: 'Brave Wallet', provider: p });
      } else if (p.isPhantom) {
        results.push({ id: 'phantom', name: 'Phantom', provider: p });
      } else {
        results.push({ id: 'injected', name: 'Injected Wallet', provider: p });
      }
    }
  } else {
    // Single injected provider
    if (rawEth.isMetaMask && !rawEth.isBraveWallet) {
      results.push({ id: 'metamask', name: 'MetaMask', provider: rawEth });
    } else if (rawEth.isCoinbaseWallet) {
      results.push({ id: 'coinbase', name: 'Coinbase Wallet', provider: rawEth });
    } else if (rawEth.isBraveWallet) {
      results.push({ id: 'brave', name: 'Brave Wallet', provider: rawEth });
    } else if (rawEth.isPhantom) {
      results.push({ id: 'phantom', name: 'Phantom', provider: rawEth });
    } else {
      results.push({ id: 'injected', name: 'Browser Wallet', provider: rawEth });
    }
  }

  return results;
}

/**
 * Detects all available wallet options for the current device and environment
 */
export function getAvailableWalletOptions(): WalletOption[] {
  const isWeb = Platform.OS === 'web';
  const legacyInjected = getLegacyInjectedProviders();
  const options: WalletOption[] = [];

  // 1. Add EIP-6963 Discovered Providers
  for (const item of discoveredEIP6963Providers) {
    const isMetaMask = item.info.name.toLowerCase().includes('metamask');
    options.push({
      id: `eip6963-${item.info.uuid}`,
      name: item.info.name,
      subtitle: 'Browser Extension (Detected via EIP-6963)',
      type: 'injected',
      icon: isMetaMask ? 'wallet' : 'cube',
      isDetected: true,
      provider: item.provider,
      actionText: 'Connect',
    });
  }

  // 2. Add Legacy Injected Providers (avoiding duplicates with EIP-6963)
  for (const legacy of legacyInjected) {
    const alreadyAdded = options.some(
      (o) => o.name.toLowerCase() === legacy.name.toLowerCase()
    );
    if (!alreadyAdded) {
      options.push({
        id: legacy.id,
        name: legacy.name,
        subtitle: 'Browser Extension (Detected)',
        type: 'injected',
        icon: legacy.id === 'metamask' ? 'wallet' : 'cube',
        isDetected: true,
        provider: legacy.provider,
        actionText: 'Connect',
      });
    }
  }

  // 3. If MetaMask extension is NOT detected, still provide it as an option
  const hasMetaMaskInjected = options.some(
    (o) => o.name.toLowerCase().includes('metamask') && o.isDetected
  );
  if (!hasMetaMaskInjected && isWeb) {
    options.push({
      id: 'metamask-web-fallback',
      name: 'MetaMask',
      subtitle: 'Extension not detected in this browser',
      type: 'injected',
      icon: 'wallet',
      isDetected: false,
      actionText: 'Install / Connect',
    });
  }

  // 4. Mobile Deep Link Options (MetaMask Mobile, Coinbase Mobile)
  options.push({
    id: 'metamask-mobile',
    name: 'MetaMask Mobile',
    subtitle: 'Open directly in MetaMask App Browser',
    type: 'deeplink',
    icon: 'phone-portrait-outline',
    isDetected: true,
    actionText: 'Open in App',
  });

  // 5. QR Code Option for cross-device mobile scanning
  options.push({
    id: 'mobile-qr',
    name: 'Scan Mobile QR Code',
    subtitle: 'Scan with camera or wallet on any phone/tablet',
    type: 'qr',
    icon: 'qr-code-outline',
    isDetected: true,
    actionText: 'View QR',
  });

  // 6. Verified Demo Sepolia Wallet (Instant Evaluation without extension)
  options.push({
    id: 'demo-sepolia',
    name: 'Verified Sepolia Demo Wallet',
    subtitle: 'Instant testnet identity (0x71C5...5949)',
    type: 'demo',
    icon: 'shield-checkmark',
    isDetected: true,
    actionText: 'Instant Connect',
  });

  return options;
}

/**
 * Standardized human-readable error messages for wallet interactions
 */
export function formatWalletError(error: any): string {
  if (!error) return 'An unknown wallet connection error occurred.';

  const message = error.message || error.toString() || '';
  const code = error.code;

  if (code === 4001 || message.includes('User rejected') || message.includes('User denied')) {
    return 'Connection or signature request was cancelled by the user.';
  }
  if (code === -32002 || message.includes('already pending')) {
    return 'A connection request is already pending in your wallet. Please open your wallet app or extension.';
  }
  if (code === 4902 || message.includes('Unrecognized chain')) {
    return 'Sepolia testnet is not yet added to your wallet. CarbonQuest will prompt you to add it.';
  }
  if (message.includes('No accounts selected')) {
    return 'No Ethereum accounts were selected in your wallet extension.';
  }
  if (message.includes('Network request failed') || message.includes('Failed to fetch')) {
    return 'Could not communicate with the backend authentication service. Please check connectivity.';
  }

  return message.length > 120 ? `${message.slice(0, 120)}...` : message;
}
