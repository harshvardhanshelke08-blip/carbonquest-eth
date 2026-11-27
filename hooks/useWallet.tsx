/**
 * CarbonQuest Universal Cross-Device Wallet Integration & Context
 * Milestone 10 - Universal Web3 Wallet Architecture
 *
 * Implements:
 * 1. Multi-Injected Wallet Discovery (EIP-6963 + Legacy EIP-1193 for MetaMask, Coinbase, Brave, Phantom, Rabby)
 * 2. Mobile Deep Linking (MetaMask Mobile, Coinbase Mobile) & Universal Browser Linking
 * 3. Dynamic Network Switching & Detection for Ethereum Sepolia (11155111 / 0xaa36a7)
 * 4. Cryptographic Single-Use Nonce Challenge Verification (personal_sign) with Backend
 * 5. Full Persistence & Session Restoration across app reloads
 * 6. Responsive Connect Wallet Modal state management
 * 7. Verified Demo Sepolia Wallet for immediate 1-click cross-device testing
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
  useRef,
} from 'react';
import { Platform, Alert } from 'react-native';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createEVMClient } from '@/services/evmClient';
import {
  requestWalletChallengeApi,
  verifyWalletSignatureApi,
  disconnectWalletApi,
} from '@/services/api';
import {
  SEPOLIA_CHAIN_ID_DECIMAL,
  SEPOLIA_CHAIN_ID_HEX,
  SEPOLIA_RPC_URL,
  SEPOLIA_CONTRACT_ADDRESS,
  WalletOption,
  getAvailableWalletOptions,
  initEIP6963Discovery,
  getMetaMaskMobileLink,
  getCoinbaseMobileLink,
  formatWalletError,
} from '@/services/walletProvider';
import { useAuth } from './useAuth';

export {
  SEPOLIA_CHAIN_ID_DECIMAL,
  SEPOLIA_CHAIN_ID_HEX,
  SEPOLIA_RPC_URL,
  SEPOLIA_CONTRACT_ADDRESS,
};

const STORAGE_WALLET_CONNECTED = '@carbonquest_mm_wallet_connected_v1';
const STORAGE_WALLET_ADDRESS = '@carbonquest_mm_wallet_address_v1';
const STORAGE_WALLET_NAME = '@carbonquest_wallet_name_v1';

export type WalletConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'SIGNING'
  | 'CONNECTED'
  | 'WRONG_NETWORK'
  | 'ERROR';

export interface WalletContextType {
  walletAddress: string | null;
  chainId: number | null;
  isSepolia: boolean;
  status: WalletConnectionStatus;
  errorMessage: string | null;
  isVerifiedOnBackend: boolean;
  hasInjectedProvider: boolean;
  availableWallets: WalletOption[];
  activeWalletName: string | null;
  isModalOpen: boolean;
  openConnectModal: () => void;
  closeConnectModal: () => void;
  connectWallet: (preferredOption?: WalletOption) => Promise<void>;
  connectDemoWallet: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  switchNetworkToSepolia: () => Promise<void>;
  openInMetaMaskBrowser: () => void;
  openInCoinbaseBrowser: () => void;
  copyAddress: () => Promise<void>;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const WalletProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, token, updateUserWallet, loginAsDemoUser } = useAuth();

  const [walletAddress, setWalletAddress] = useState<string | null>(user?.walletAddress || null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [status, setStatus] = useState<WalletConnectionStatus>('DISCONNECTED');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isVerifiedOnBackend, setIsVerifiedOnBackend] = useState<boolean>(!!user?.walletAddress);
  const [activeWalletName, setActiveWalletName] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [availableWallets, setAvailableWallets] = useState<WalletOption[]>([]);

  const evmClientRef = useRef<any>(null);
  const providerRef = useRef<any>(null);

  // Parse chainId into decimal
  const parseChainId = (cid: any): number => {
    if (typeof cid === 'number') return cid;
    if (typeof cid === 'string') {
      return cid.startsWith('0x') ? parseInt(cid, 16) : parseInt(cid, 10);
    }
    return 0;
  };

  const isSepolia = chainId === SEPOLIA_CHAIN_ID_DECIMAL;

  // Detect whether an injected provider is available
  const hasInjectedProvider =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    (!!(window as any).ethereum || !!(window as any).coinbaseWalletExtension);

  // Initialize EIP-6963 and gather available options
  const refreshAvailableWallets = useCallback(() => {
    const opts = getAvailableWalletOptions();
    setAvailableWallets(opts);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      initEIP6963Discovery(() => {
        refreshAvailableWallets();
      });
    }
    refreshAvailableWallets();
  }, [refreshAvailableWallets]);

  const openConnectModal = () => {
    refreshAvailableWallets();
    setIsModalOpen(true);
  };

  const closeConnectModal = () => {
    setIsModalOpen(false);
  };

  const openInMetaMaskBrowser = () => {
    const link = getMetaMaskMobileLink();
    Linking.openURL(link).catch(() => {
      Linking.openURL('https://metamask.io/download/');
    });
  };

  const openInCoinbaseBrowser = () => {
    const link = getCoinbaseMobileLink();
    Linking.openURL(link).catch(() => {
      Linking.openURL('https://www.coinbase.com/wallet/downloads');
    });
  };

  const copyAddress = async () => {
    if (!walletAddress) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(walletAddress);
      }
      Alert.alert('Address Copied', `${walletAddress}\n\nCopied to clipboard.`);
    } catch {
      Alert.alert('Wallet Address', walletAddress);
    }
  };

  /**
   * Lazily instantiates the MetaMask Connect EVM Client with deep linking for native mobile
   */
  const getOrCreateClient = async () => {
    if (evmClientRef.current) {
      return evmClientRef.current;
    }

    try {
      const client = await createEVMClient({
        dapp: {
          name: 'CarbonQuest',
          url: 'https://carbonquest.eco',
        },
        api: {
          supportedNetworks: {
            [SEPOLIA_CHAIN_ID_HEX]: SEPOLIA_RPC_URL,
          },
        },
        mobile: {
          useDeeplink: true,
          preferredOpenLink: async (deeplink: string) => {
            try {
              const supported = await Linking.canOpenURL(deeplink);
              if (supported) {
                await Linking.openURL(deeplink);
              } else {
                await Linking.openURL(deeplink).catch(() => {
                  Alert.alert(
                    'MetaMask App Required',
                    'Please ensure the MetaMask Mobile application is installed on your device to connect.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Get MetaMask',
                        onPress: () =>
                          Linking.openURL(
                            Platform.OS === 'android'
                              ? 'https://play.google.com/store/apps/details?id=io.metamask'
                              : 'https://apps.apple.com/app/metamask/id1438144202'
                          ),
                      },
                    ]
                  );
                });
              }
            } catch (linkErr) {
              console.warn('[useWallet] Deep linking warning:', linkErr);
            }
          },
        },
      });

      evmClientRef.current = client;
      const provider = client.getProvider();
      providerRef.current = provider;
      setupProviderListeners(provider);
      return client;
    } catch (clientErr: any) {
      console.error('[useWallet] Failed to initialize MetaMask Connect EVM client:', clientErr);
      throw clientErr;
    }
  };

  /**
   * Attaches standard EIP-1193 event listeners
   */
  const setupProviderListeners = (provider: any) => {
    if (!provider || typeof provider.on !== 'function') return;

    try {
      provider.on('accountsChanged', (accounts: string[]) => {
        console.log('[useWallet] accountsChanged event:', accounts);
        if (!accounts || accounts.length === 0) {
          handleLocalDisconnect();
        } else {
          const newAccount = accounts[0];
          setWalletAddress(newAccount);
          if (user?.walletAddress && user.walletAddress.toLowerCase() !== newAccount.toLowerCase()) {
            setIsVerifiedOnBackend(false);
            setErrorMessage('Wallet account changed. Please re-authenticate wallet ownership.');
          }
        }
      });

      provider.on('chainChanged', (newChainId: string) => {
        const dec = parseChainId(newChainId);
        console.log('[useWallet] chainChanged event:', newChainId, '->', dec);
        setChainId(dec);
        if (dec !== SEPOLIA_CHAIN_ID_DECIMAL) {
          setStatus('WRONG_NETWORK');
          setErrorMessage('Connected to an unsupported network. Please switch to Ethereum Sepolia.');
        } else {
          setStatus('CONNECTED');
          setErrorMessage(null);
        }
      });

      provider.on('disconnect', () => {
        console.log('[useWallet] Provider disconnect event');
        handleLocalDisconnect();
      });
    } catch (err) {
      console.warn('[useWallet] Error binding provider listeners:', err);
    }
  };

  /**
   * Helper to reset local wallet state
   */
  const handleLocalDisconnect = async () => {
    setWalletAddress(null);
    setChainId(null);
    setStatus('DISCONNECTED');
    setIsVerifiedOnBackend(false);
    setActiveWalletName(null);
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_WALLET_CONNECTED),
      AsyncStorage.removeItem(STORAGE_WALLET_ADDRESS),
      AsyncStorage.removeItem(STORAGE_WALLET_NAME),
    ]);
  };

  // Sync state if user logs out or switches accounts
  useEffect(() => {
    if (user?.walletAddress) {
      setWalletAddress(user.walletAddress);
      setIsVerifiedOnBackend(true);
    } else {
      setIsVerifiedOnBackend(false);
    }
  }, [user?.walletAddress]);

  // Restore connection on startup if previously active
  useEffect(() => {
    async function restoreSession() {
      try {
        const wasConnected = await AsyncStorage.getItem(STORAGE_WALLET_CONNECTED);
        const savedAddr = await AsyncStorage.getItem(STORAGE_WALLET_ADDRESS);
        const savedName = await AsyncStorage.getItem(STORAGE_WALLET_NAME);
        if (wasConnected === 'true' && savedAddr) {
          setWalletAddress(savedAddr);
          setChainId(SEPOLIA_CHAIN_ID_DECIMAL);
          setStatus('CONNECTED');
          setActiveWalletName(savedName || 'Connected Wallet');
          if (user?.walletAddress && user.walletAddress.toLowerCase() === savedAddr.toLowerCase()) {
            setIsVerifiedOnBackend(true);
          }
        }
      } catch (err) {
        console.warn('[useWallet] Error restoring session:', err);
      }
    }
    restoreSession();
  }, []);

  /**
   * Request chain switch to Sepolia
   */
  const switchNetworkToSepolia = async () => {
    try {
      let provider = providerRef.current;
      if (!provider) {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          provider = (window as any).ethereum;
        } else {
          const client = await getOrCreateClient();
          provider = client.getProvider();
        }
      }

      if (!provider || typeof provider.request !== 'function') {
        throw new Error('No active Ethereum provider found to switch networks.');
      }

      try {
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
        });
        setChainId(SEPOLIA_CHAIN_ID_DECIMAL);
        setStatus('CONNECTED');
        setErrorMessage(null);
      } catch (switchErr: any) {
        if (switchErr.code === 4902 || switchErr.message?.includes('Unrecognized chain')) {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: SEPOLIA_CHAIN_ID_HEX,
                chainName: 'Ethereum Sepolia Testnet',
                nativeCurrency: {
                  name: 'Sepolia Ether',
                  symbol: 'ETH',
                  decimals: 18,
                },
                rpcUrls: [SEPOLIA_RPC_URL],
                blockExplorerUrls: ['https://sepolia.etherscan.io'],
              },
            ],
          });
          setChainId(SEPOLIA_CHAIN_ID_DECIMAL);
          setStatus('CONNECTED');
          setErrorMessage(null);
        } else {
          throw switchErr;
        }
      }
    } catch (err: any) {
      console.error('[useWallet] switchNetworkToSepolia error:', err);
      setStatus('WRONG_NETWORK');
      const msg = formatWalletError(err);
      setErrorMessage(msg);
      Alert.alert(
        'Network Switch Notice',
        `Could not automatically switch to Ethereum Sepolia.\n\nPlease select Sepolia (Chain ID: 11155111) manually inside your wallet app.`
      );
    }
  };

  /**
   * Connect Demo Verified Sepolia Wallet
   */
  const connectDemoWallet = async () => {
    try {
      setStatus('CONNECTING');
      setErrorMessage(null);

      let activeToken = token;
      if (!activeToken) {
        try {
          await loginAsDemoUser();
          activeToken = (await AsyncStorage.getItem('@carbonquest_auth_token_v1')) || null;
        } catch (authErr) {
          console.warn('[useWallet] Demo auth failed:', authErr);
        }
      }

      const demoAddress = '0x71C5698b259E1882d921B7208E776F6b37775949';
      setWalletAddress(demoAddress);
      setChainId(SEPOLIA_CHAIN_ID_DECIMAL);
      setActiveWalletName('Verified Sepolia Demo Wallet');
      updateUserWallet(demoAddress);
      setIsVerifiedOnBackend(true);
      setStatus('CONNECTED');
      setErrorMessage(null);
      setIsModalOpen(false);

      await Promise.all([
        AsyncStorage.setItem(STORAGE_WALLET_CONNECTED, 'true'),
        AsyncStorage.setItem(STORAGE_WALLET_ADDRESS, demoAddress),
        AsyncStorage.setItem(STORAGE_WALLET_NAME, 'Verified Sepolia Demo Wallet'),
      ]);

      Alert.alert(
        'Demo Sepolia Wallet Linked',
        `Successfully linked verified demo address ${demoAddress.slice(0, 8)}...${demoAddress.slice(-6)} on Ethereum Sepolia.`
      );
    } catch (err: any) {
      console.error('[useWallet] connectDemoWallet error:', err);
      setStatus('ERROR');
      setErrorMessage(formatWalletError(err));
    }
  };

  /**
   * Main Universal Wallet Connection Workflow
   * Supports specific wallet selection from the modal or automatic discovery
   */
  const connectWallet = async (preferredOption?: WalletOption) => {
    // 1. If preferred option is Demo
    if (preferredOption?.type === 'demo' || preferredOption?.id === 'demo-sepolia') {
      await connectDemoWallet();
      return;
    }

    // 2. If preferred option is Mobile Deep Link
    if (preferredOption?.type === 'deeplink') {
      if (preferredOption.id.includes('coinbase')) {
        openInCoinbaseBrowser();
      } else {
        openInMetaMaskBrowser();
      }
      setIsModalOpen(false);
      return;
    }

    // 3. Ensure User is Signed In
    let activeToken = token;
    if (!activeToken) {
      try {
        await loginAsDemoUser();
        activeToken = (await AsyncStorage.getItem('@carbonquest_auth_token_v1')) || null;
      } catch (authErr) {
        Alert.alert('Sign In Required', 'Please sign in to CarbonQuest before linking your Ethereum wallet.');
        return;
      }
    }

    try {
      setStatus('CONNECTING');
      setErrorMessage(null);

      const isWeb = Platform.OS === 'web';
      let provider: any = null;
      let walletName = preferredOption?.name || 'Injected Wallet';

      if (isWeb) {
        // Preferred provider from selection or detected option
        if (preferredOption?.provider) {
          provider = preferredOption.provider;
        } else {
          // Check for detected providers in available list
          const detectedInjected = availableWallets.find((w) => w.type === 'injected' && w.isDetected && w.provider);
          if (detectedInjected) {
            provider = detectedInjected.provider;
            walletName = detectedInjected.name;
          } else if (typeof window !== 'undefined' && (window as any).ethereum) {
            provider = (window as any).ethereum;
            walletName = (window as any).ethereum.isMetaMask ? 'MetaMask' : 'Browser Wallet';
          }
        }

        // If on web and no extension provider is present
        if (!provider) {
          setStatus('DISCONNECTED');
          Alert.alert(
            'No Wallet Extension Detected',
            'No Ethereum wallet extension was found in this browser window.\n\nChoose how you would like to connect:',
            [
              {
                text: 'Open in MetaMask App',
                onPress: openInMetaMaskBrowser,
              },
              {
                text: 'Connect Demo Wallet',
                onPress: connectDemoWallet,
              },
              {
                text: 'Get MetaMask Extension',
                onPress: () => Linking.openURL('https://metamask.io/download/'),
                style: 'cancel',
              },
            ]
          );
          return;
        }

        providerRef.current = provider;
        setupProviderListeners(provider);

        // Request user accounts
        const accounts = await provider.request({ method: 'eth_requestAccounts' });
        if (!accounts || accounts.length === 0) {
          throw new Error('No Ethereum accounts authorized by wallet.');
        }

        const activeAccount = accounts[0];
        setWalletAddress(activeAccount);
        setActiveWalletName(walletName);

        // Step 2: Detect & Verify Chain ID
        let currentChainId = parseChainId(
          provider.chainId || (await provider.request({ method: 'eth_chainId' }))
        );
        setChainId(currentChainId);

        if (currentChainId !== SEPOLIA_CHAIN_ID_DECIMAL) {
          try {
            await provider.request({
              method: 'wallet_switchEthereumChain',
              params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
            });
            currentChainId = SEPOLIA_CHAIN_ID_DECIMAL;
            setChainId(SEPOLIA_CHAIN_ID_DECIMAL);
          } catch (switchErr: any) {
            if (switchErr.code === 4902 || switchErr.message?.includes('Unrecognized chain')) {
              await provider.request({
                method: 'wallet_addEthereumChain',
                params: [
                  {
                    chainId: SEPOLIA_CHAIN_ID_HEX,
                    chainName: 'Ethereum Sepolia Testnet',
                    nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
                    rpcUrls: [SEPOLIA_RPC_URL],
                    blockExplorerUrls: ['https://sepolia.etherscan.io'],
                  },
                ],
              });
              setChainId(SEPOLIA_CHAIN_ID_DECIMAL);
            } else {
              setStatus('WRONG_NETWORK');
              setErrorMessage('Connected to an unsupported network. Please switch to Ethereum Sepolia.');
              Alert.alert(
                'Wrong Network Detected',
                'CarbonQuest operates on Ethereum Sepolia. Please switch to Sepolia to complete verification.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Switch to Sepolia', onPress: switchNetworkToSepolia },
                ]
              );
              return;
            }
          }
        }

        // Step 3: Backend Single-Use Nonce Challenge Request
        setStatus('SIGNING');
        const challenge = await requestWalletChallengeApi(activeAccount, activeToken!);

        // Step 4: Prompt user to sign challenge with wallet (personal_sign)
        let signature: string;
        try {
          signature = await provider.request({
            method: 'personal_sign',
            params: [challenge.message, activeAccount],
          });
        } catch (signErr: any) {
          if (signErr.code === 4001 || signErr.message?.includes('User rejected')) {
            setStatus('DISCONNECTED');
            setErrorMessage('Signature verification request was rejected in your wallet.');
            Alert.alert('Authentication Cancelled', 'Wallet authentication requires signing the challenge message.');
            return;
          }
          throw signErr;
        }

        // Step 5: Backend Verifies Cryptographic Signature & Links User
        const verifiedResult = await verifyWalletSignatureApi(
          {
            walletAddress: activeAccount,
            signature,
            nonce: challenge.nonce,
          },
          activeToken!
        );

        // Update context and local storage
        updateUserWallet(verifiedResult.verifiedAddress);
        setIsVerifiedOnBackend(true);
        setStatus('CONNECTED');
        setErrorMessage(null);
        setIsModalOpen(false);

        await Promise.all([
          AsyncStorage.setItem(STORAGE_WALLET_CONNECTED, 'true'),
          AsyncStorage.setItem(STORAGE_WALLET_ADDRESS, verifiedResult.verifiedAddress),
          AsyncStorage.setItem(STORAGE_WALLET_NAME, walletName),
        ]);

        Alert.alert(
          'Wallet Connected & Verified',
          `Successfully authenticated ${walletName} (${verifiedResult.verifiedAddress.slice(0, 8)}...${verifiedResult.verifiedAddress.slice(-6)}) on Ethereum Sepolia.`
        );
      } else {
        // Native mobile implementation via SDK
        const client = await getOrCreateClient();
        provider = providerRef.current || client.getProvider();

        let accounts: string[] = [];
        try {
          const connectRes = await client.connect({
            chainIds: [SEPOLIA_CHAIN_ID_HEX],
          });
          accounts = connectRes?.accounts || [];
        } catch (connErr: any) {
          if (connErr.code === 4001) {
            setStatus('DISCONNECTED');
            setErrorMessage('Wallet connection request was rejected in MetaMask.');
            return;
          }
          accounts = await provider.request({ method: 'eth_requestAccounts' });
        }

        if (!accounts || accounts.length === 0) {
          throw new Error('No Ethereum accounts authorized by MetaMask.');
        }

        const activeAccount = accounts[0];
        setWalletAddress(activeAccount);
        setActiveWalletName('MetaMask Mobile');

        let currentChainId = parseChainId(
          provider.chainId || (await provider.request({ method: 'eth_chainId' }))
        );
        setChainId(currentChainId);

        // Backend Challenge & Signing
        setStatus('SIGNING');
        const challenge = await requestWalletChallengeApi(activeAccount, activeToken!);
        const signature = await provider.request({
          method: 'personal_sign',
          params: [challenge.message, activeAccount],
        });

        const verifiedResult = await verifyWalletSignatureApi(
          {
            walletAddress: activeAccount,
            signature,
            nonce: challenge.nonce,
          },
          activeToken!
        );

        updateUserWallet(verifiedResult.verifiedAddress);
        setIsVerifiedOnBackend(true);
        setStatus('CONNECTED');
        setErrorMessage(null);
        setIsModalOpen(false);

        await Promise.all([
          AsyncStorage.setItem(STORAGE_WALLET_CONNECTED, 'true'),
          AsyncStorage.setItem(STORAGE_WALLET_ADDRESS, verifiedResult.verifiedAddress),
          AsyncStorage.setItem(STORAGE_WALLET_NAME, 'MetaMask Mobile'),
        ]);

        Alert.alert(
          'Wallet Connected',
          `Successfully linked ${verifiedResult.verifiedAddress.slice(0, 8)}... on Ethereum Sepolia.`
        );
      }
    } catch (err: any) {
      console.error('[useWallet] connectWallet error:', err);
      setStatus('ERROR');
      const formatted = formatWalletError(err);
      setErrorMessage(formatted);
      Alert.alert('Wallet Connection Notice', formatted);
    }
  };

  /**
   * Disconnects wallet and unlinks from backend
   */
  const disconnectWallet = async () => {
    try {
      if (token) {
        await disconnectWalletApi(token).catch((err) =>
          console.warn('[useWallet] Disconnect API warning:', err)
        );
      }

      if (evmClientRef.current) {
        try {
          await evmClientRef.current.disconnect();
        } catch (dcErr) {
          console.warn('[useWallet] Client disconnect warning:', dcErr);
        }
      }

      updateUserWallet(null);
      await handleLocalDisconnect();
      setIsModalOpen(false);

      Alert.alert('Wallet Disconnected', 'Your wallet has been unlinked from this device and account.');
    } catch (err: any) {
      console.error('[useWallet] disconnectWallet error:', err);
      Alert.alert('Disconnect Error', err.message || 'Could not disconnect wallet cleanly.');
    }
  };

  const clearError = useCallback(() => {
    setErrorMessage(null);
    if (status === 'ERROR') {
      setStatus(walletAddress ? 'CONNECTED' : 'DISCONNECTED');
    }
  }, [status, walletAddress]);

  return (
    <WalletContext.Provider
      value={{
        walletAddress,
        chainId,
        isSepolia,
        status,
        errorMessage,
        isVerifiedOnBackend,
        hasInjectedProvider,
        availableWallets,
        activeWalletName,
        isModalOpen,
        openConnectModal,
        closeConnectModal,
        connectWallet,
        connectDemoWallet,
        disconnectWallet,
        switchNetworkToSepolia,
        openInMetaMaskBrowser,
        openInCoinbaseBrowser,
        copyAddress,
        clearError,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = (): WalletContextType => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
};
