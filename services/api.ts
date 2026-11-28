/**
 * CarbonQuest Backend REST API Service
 * Milestone 5 - Mobile App to Node.js/Express & PostgreSQL Connection
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DashboardActivity, ActivityCategory } from '@/types/dashboard';
import { getCategoryDefinition } from '@/constants/categories';
import {
  getStandaloneActivities,
  getStandaloneActivityById,
  createStandaloneActivity,
  standaloneLogin,
  standaloneRegister,
  getStandaloneVerificationQueue,
  getStandaloneVerificationStats,
  approveStandaloneActivity,
  rejectStandaloneActivity,
  getStandaloneAdminUsers,
  updateStandaloneUserRole,
  getStandaloneBlockchainAudit,
  revokeStandaloneActivityApproval,
  generateStandaloneWalletChallenge,
  verifyStandaloneWalletSignature,
  disconnectStandaloneWallet,
  getStandaloneVotingConfig,
  updateStandaloneVotingConfig,
  submitStandaloneAppeal,
  resolveStandaloneAppeal,
  initiateStandaloneFraudInvestigation,
  revokeStandaloneFraud,
} from './standaloneStore';

// Default Mac Wi-Fi LAN IP fallback when running on physical mobile devices
const DEFAULT_MAC_LAN_IP = '172.25.1.239';
const DEFAULT_BACKEND_PORT = '5001';

let runtimeCustomApiUrl: string | null = null;

export const setRuntimeApiUrl = (url: string | null) => {
  runtimeCustomApiUrl = url && url.trim().length > 0 ? url.trim() : null;
};

export const getRuntimeApiUrl = (): string | null => {
  return runtimeCustomApiUrl;
};

/**
 * Dynamically and reliably resolves the backend API URL:
 * - Prioritizes runtime custom URL if manually configured.
 * - On Web: dynamically uses the current browser hostname/protocol.
 * - On Mobile (Android/iOS): detects Expo host IP from Constants.expoConfig.hostUri.
 * - Seamlessly falls back to current LAN IP (172.25.1.239) or Standalone Store.
 */
export const getApiBaseUrl = (): string => {
  if (runtimeCustomApiUrl) {
    return runtimeCustomApiUrl;
  }

  // Web platform: dynamically match current window host
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location && window.location.hostname) {
      const port = window.location.port;
      // In unified single-port mode or public tunnel, port is 5001 or standard 80/443 (empty)
      if (port === DEFAULT_BACKEND_PORT || port === '' || port === '80' || port === '443') {
        return `${window.location.protocol}//${window.location.host}/api`;
      }
      // If running through dev Metro bundler (e.g. port 8081), target backend port 5001
      const hostname = window.location.hostname;
      const protocol = window.location.protocol || 'http:';
      return `${protocol}//${hostname}:${DEFAULT_BACKEND_PORT}/api`;
    }
    return `http://localhost:${DEFAULT_BACKEND_PORT}/api`;
  }

  // Mobile platform: dynamically detect host machine IP from Expo packager
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:${DEFAULT_BACKEND_PORT}/api`;
    }
  }

  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    const trimmed = envUrl.trim();
    if (trimmed.includes('localhost') || trimmed.includes('127.0.0.1')) {
      return trimmed.replace(/localhost|127\.0\.0\.1/, DEFAULT_MAC_LAN_IP);
    }
    return trimmed;
  }

  return `http://${DEFAULT_MAC_LAN_IP}:${DEFAULT_BACKEND_PORT}/api`;
};

export interface VotingTallyDto {
  approvals: number;
  rejections: number;
  totalVotes: number;
  minApprovalsRequired: number;
  totalAssignedVerifiers: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  eligibleForRegistration: boolean;
  isConsensusReached: boolean;
}

export interface AppealDto {
  id: string;
  activityId: string;
  userId: string;
  reason: string;
  additionalEvidenceUrl?: string | null;
  evidenceHash?: string | null;
  status: 'PENDING' | 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED';
  decisionNotes?: string | null;
  reviewedByUserId?: string | null;
  reviewedByUser?: { id: string; name: string; email: string };
  isRevocationAppeal?: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  user?: { id: string; name: string; email: string };
}

export interface BackendActivityDto {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  location: string;
  activityDate: string;
  evidenceImageUrl: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  // Blockchain Integration Fields (Milestone 9)
  blockchainStatus?: 'NOT_SUBMITTED' | 'PENDING' | 'CONFIRMED' | 'FAILED';
  onChainActivityId?: string | null;
  evidenceHash?: string | null;
  categoryHash?: string | null;
  transactionHash?: string | null;
  contractAddress?: string | null;
  chainId?: number | null;
  blockNumber?: number | null;
  blockchainSubmittedAt?: string | null;
  blockchainConfirmedAt?: string | null;
  blockchainError?: string | null;
  // Fraud & Revocation Fields (Milestone 11)
  underInvestigation?: boolean;
  investigationReason?: string | null;
  investigationEvidenceUrl?: string | null;
  investigationStartedAt?: string | null;
  isRevoked?: boolean;
  revocationReason?: string | null;
  revokedAt?: string | null;
  revokedByUserId?: string | null;
  revocationTxHash?: string | null;
  user?: {
    id: string;
    name: string;
    email: string;
    walletAddress?: string | null;
  };
  verifications?: Array<{
    id: string;
    verifierId?: string;
    decision: string;
    remarks: string | null;
    verifiedAt: string;
    verifier?: {
      id: string;
      name: string;
      email: string;
      walletAddress?: string | null;
    };
  }>;
  appeals?: AppealDto[];
  tally?: VotingTallyDto;
}

export interface CreateActivityPayload {
  userId?: string;
  title: string;
  description: string;
  category: string;
  location: string;
  activityDate: string;
  evidenceImageUrl?: string | null;
  evidenceBase64?: string | null;
}

/**
 * Sanitizes evidence image URI before sending to the backend:
 * - If it's a local device file URI (file://, content://, ph://), returns null
 *   so local device paths are never passed off as public web URLs.
 * - Cloudinary URLs and other HTTPS URLs are safe to send to the backend.
 */
export const sanitizeEvidenceForBackend = (uri?: string | null): string | null => {
  if (!uri) return null;
  const trimmed = uri.trim();
  // Strip local device URIs — these are not accessible by the backend server
  if (
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://')
  ) {
    return null;
  }
  // Cloudinary URLs and other HTTPS URLs are safe to send to the backend
  return trimmed;
};

/**
 * Uploads a photo evidence file to the backend Cloudinary upload endpoint.
 * Returns the persistent Cloudinary HTTPS URL for the image.
 */
export async function uploadEvidenceImageApi(
  photoUri: string,
  token: string
): Promise<string> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}/upload/evidence`;

  // Build FormData with the image file
  const formData = new FormData();

  // React Native FormData vs Web browser FormData
  const filename = photoUri.split('/').pop() || 'evidence.jpg';
  const mimeType = filename.endsWith('.png') ? 'image/png' : 'image/jpeg';

  if (Platform.OS === 'web') {
    // In web browsers, convert blob/data URI into a true Blob before appending
    try {
      const res = await fetch(photoUri);
      const blob = await res.blob();
      formData.append('evidence', blob, filename);
    } catch (blobErr) {
      console.warn('[uploadEvidenceImageApi] Fallback for web blob creation:', blobErr);
      formData.append('evidence', {
        uri: photoUri,
        name: filename,
        type: mimeType,
      } as any);
    }
  } else {
    formData.append('evidence', {
      uri: photoUri,
      name: filename,
      type: mimeType,
    } as any);
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      // Do NOT set Content-Type manually — fetch sets it automatically for FormData
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Image upload failed: ${errorText}`);
  }

  const json = await response.json();
  if (!json.success || !json.url) {
    throw new Error('Image upload returned invalid response');
  }

  return json.url as string;
}

/**
 * Transforms a backend PostgreSQL Activity record into a frontend DashboardActivity
 */
export const mapBackendActivityToDashboard = (
  backendAct: BackendActivityDto,
  localPhotoUri?: string | null
): DashboardActivity => {
  const categoryDef = getCategoryDefinition(backendAct.category as ActivityCategory);

  // Format human-readable date
  let formattedDate = 'Recent';
  try {
    const d = new Date(backendAct.activityDate);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) {
      formattedDate = `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else {
      formattedDate = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  } catch {
    formattedDate = backendAct.activityDate.split('T')[0] || 'Recent';
  }

  // Map backend status enum to UI status
  let uiStatus: DashboardActivity['status'] = 'pending';
  if (backendAct.status === 'APPROVED') {
    uiStatus = 'verified';
  } else if (backendAct.status === 'REJECTED') {
    uiStatus = 'rejected';
  } else {
    uiStatus = 'pending';
  }

  // Determine evidence type and active photo URI
  const isRemote = !!backendAct.evidenceImageUrl && !backendAct.evidenceImageUrl.startsWith('file:');
  const activePhoto = localPhotoUri || backendAct.evidenceImageUrl || undefined;
  const evidenceType: DashboardActivity['evidenceType'] = isRemote
    ? 'remote_url'
    : activePhoto
    ? 'local_device'
    : 'none';

  return {
    id: backendAct.id,
    title: backendAct.title,
    category: backendAct.category as ActivityCategory,
    categoryLabel: categoryDef.label,
    description: backendAct.description,
    date: formattedDate,
    status: uiStatus,
    impactValue: categoryDef.estimatedImpact,
    points: categoryDef.defaultPoints,
    iconName: categoryDef.icon,
    location: backendAct.location,
    photoUri: activePhoto,
    evidenceType,
    isLocalOnly: false,
    createdAt: new Date(backendAct.createdAt).getTime(),
    // Blockchain metadata
    blockchainStatus: backendAct.blockchainStatus || 'NOT_SUBMITTED',
    onChainActivityId: backendAct.onChainActivityId,
    evidenceHash: backendAct.evidenceHash,
    categoryHash: backendAct.categoryHash,
    transactionHash: backendAct.transactionHash,
    contractAddress: backendAct.contractAddress,
    chainId: backendAct.chainId,
    blockNumber: backendAct.blockNumber,
    blockchainSubmittedAt: backendAct.blockchainSubmittedAt,
    blockchainConfirmedAt: backendAct.blockchainConfirmedAt,
    blockchainError: backendAct.blockchainError,
    // Governance & Audit Fields
    underInvestigation: backendAct.underInvestigation,
    investigationReason: backendAct.investigationReason,
    isRevoked: backendAct.isRevoked,
    revocationReason: backendAct.revocationReason,
    revocationTxHash: backendAct.revocationTxHash,
    verifications: backendAct.verifications as any,
    appeals: backendAct.appeals as any,
    tally: backendAct.tally as any,
  };
};

/**
 * Custom fetch wrapper with timeout and standardized error handling
 */
async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs = 8000
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  // Build headers and automatically inject saved auth token if available
  const headersObj: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (!headersObj['Authorization']) {
    try {
      const storedToken = await AsyncStorage.getItem('@carbonquest_auth_token_v1');
      if (storedToken) {
        headersObj['Authorization'] = `Bearer ${storedToken}`;
      }
    } catch {
      // Ignore async storage error
    }
  }

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: headersObj,
    });

    clearTimeout(timer);

    let jsonResponse: any = null;
    const text = await response.text();
    if (text) {
      try {
        jsonResponse = JSON.parse(text);
      } catch {
        // Not valid JSON
      }
    }

    if (!response.ok) {
      const serverErrMsg =
        jsonResponse?.error?.message ||
        jsonResponse?.message ||
        `HTTP Error ${response.status}: ${response.statusText}`;
      const err = new Error(serverErrMsg);
      (err as any).statusCode = response.status;
      (err as any).body = jsonResponse;
      throw err;
    }

    return jsonResponse as T;
  } catch (error: any) {
    clearTimeout(timer);

    if (error.name === 'AbortError') {
      throw new Error(
        `Connection timed out (${timeoutMs / 1000}s) reaching backend at ${baseUrl}.`
      );
    }

    if (
      error.message &&
      (error.message.includes('Network request failed') ||
        error.message.includes('Failed to fetch') ||
        error.message.includes('ECONNREFUSED'))
    ) {
      throw new Error(
        `Cannot connect to CarbonQuest backend at ${baseUrl}. Running in Standalone Mode.`
      );
    }

    throw error;
  }
}

/**
 * Check backend health & database connectivity
 */
export async function checkBackendHealth(): Promise<{
  connected: boolean;
  database: string;
  baseUrl: string;
}> {
  const baseUrl = getApiBaseUrl();
  try {
    const data = await apiFetch<{
      status: string;
      database: string;
    }>('/health', { method: 'GET' }, 1500);

    return {
      connected: data.status === 'healthy',
      database: data.database || 'connected',
      baseUrl,
    };
  } catch {
    return {
      connected: false,
      database: 'standalone',
      baseUrl,
    };
  }
}

/**
 * Fetch all activities from the PostgreSQL backend or Standalone Store
 */
export async function fetchActivitiesFromApi(options?: {
  status?: string;
  category?: string;
}): Promise<BackendActivityDto[]> {
  try {
    const queryParams = new URLSearchParams();
    if (options?.status) queryParams.append('status', options.status);
    if (options?.category) queryParams.append('category', options.category);

    const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
    const result = await apiFetch<{
      success: boolean;
      count: number;
      data: BackendActivityDto[];
    }>(`/activities${queryString}`, { method: 'GET' });

    return result.data || [];
  } catch (err) {
    console.log('[API] Remote server unreachable; loading from Standalone Store');
    let acts = await getStandaloneActivities();
    if (options?.status) {
      acts = acts.filter((a) => a.status === options.status);
    }
    if (options?.category) {
      acts = acts.filter((a) => a.category === options.category);
    }
    return acts;
  }
}

/**
 * Fetch a single activity by ID
 */
export async function fetchActivityByIdFromApi(id: string): Promise<BackendActivityDto> {
  try {
    const result = await apiFetch<{
      success: boolean;
      data: BackendActivityDto;
    }>(`/activities/${id}`, { method: 'GET' });

    return result.data;
  } catch {
    const local = await getStandaloneActivityById(id);
    if (local) return local;
    throw new Error('Activity not found in registry');
  }
}

/**
 * Submit a new green activity to the backend database (or Standalone Store)
 */
export async function createActivityOnApi(
  payload: CreateActivityPayload
): Promise<BackendActivityDto> {
  // Sanitize evidence URL to protect against treating local phone paths as public URLs
  const sanitizedPayload: CreateActivityPayload = {
    ...payload,
    evidenceImageUrl: sanitizeEvidenceForBackend(payload.evidenceImageUrl),
    evidenceBase64: payload.evidenceBase64 || null,
  };

  try {
    const result = await apiFetch<{
      success: boolean;
      message: string;
      data: BackendActivityDto;
    }>('/activities', {
      method: 'POST',
      body: JSON.stringify(sanitizedPayload),
    });

    return result.data;
  } catch (err) {
    console.log('[API] Remote server unreachable; saving to Standalone Store with on-device Keccak-256');
    return await createStandaloneActivity(sanitizedPayload);
  }
}

/**
 * =========================================================================
 * MILESTONE 6: AUTHENTICATION & VERIFIER API CLIENT METHODS
 * =========================================================================
 */

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'VERIFIER' | 'ADMIN';
  walletAddress?: string | null;
}

export interface AuthResponseDto {
  success: boolean;
  message?: string;
  token: string;
  user: AuthUserDto;
}

export interface VerificationStatsDto {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalCount: number;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  walletAddress?: string | null;
}

/**
 * Register a new USER account
 */
export async function registerApi(payload: RegisterPayload): Promise<AuthResponseDto> {
  try {
    return await apiFetch<AuthResponseDto>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.log('[API] Remote server unreachable; executing standalone registration');
    const res = await standaloneRegister(payload);
    return { success: true, message: 'Account created locally in Standalone Mode', token: res.token, user: res.user };
  }
}

/**
 * Authenticate with email & password
 */
export async function loginApi(email: string, password: string): Promise<AuthResponseDto> {
  try {
    return await apiFetch<AuthResponseDto>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  } catch (err) {
    console.log('[API] Remote server unreachable; executing standalone login');
    const res = await standaloneLogin(email, password);
    return { success: true, token: res.token, user: res.user };
  }
}

/**
 * Retrieve verification stats (Requires VERIFIER token)
 */
export async function fetchVerificationStatsApi(token: string): Promise<VerificationStatsDto> {
  try {
    const result = await apiFetch<{
      success: boolean;
      data: VerificationStatsDto;
    }>('/verification/stats', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return result.data;
  } catch {
    return await getStandaloneVerificationStats();
  }
}

/**
 * Retrieve pending activities for verifier review (Requires VERIFIER token)
 */
export async function fetchPendingActivitiesForVerificationApi(
  token: string
): Promise<BackendActivityDto[]> {
  try {
    const result = await apiFetch<{
      success: boolean;
      count: number;
      data: BackendActivityDto[];
    }>('/verification/pending', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return result.data || [];
  } catch {
    return await getStandaloneVerificationQueue();
  }
}

/**
 * Approve a pending activity (Requires VERIFIER token)
 */
export async function approveActivityApi(
  id: string,
  remarks: string | undefined,
  token: string
): Promise<{ activity: BackendActivityDto; verification: any }> {
  try {
    const result = await apiFetch<{
      success: boolean;
      message: string;
      data: { activity: BackendActivityDto; verification: any };
    }>(`/verification/activities/${id}/approve`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ remarks }),
    });
    return result.data;
  } catch {
    const act = await approveStandaloneActivity(id, undefined, remarks);
    return { activity: act, verification: { id: `ver-${Date.now()}`, decision: 'APPROVED' } };
  }
}

/**
 * Reject a pending activity with mandatory reason (Requires VERIFIER token)
 */
export async function rejectActivityApi(
  id: string,
  remarks: string,
  token: string
): Promise<{ activity: BackendActivityDto; verification: any }> {
  try {
    const result = await apiFetch<{
      success: boolean;
      message: string;
      data: { activity: BackendActivityDto; verification: any };
    }>(`/verification/activities/${id}/reject`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ remarks }),
    });
    return result.data;
  } catch {
    const act = await rejectStandaloneActivity(id, undefined, remarks);
    return { activity: act, verification: { id: `ver-${Date.now()}`, decision: 'REJECTED' } };
  }
}

/**
 * Retry blockchain submission for an approved activity (Requires VERIFIER token)
 */
export async function retryBlockchainSubmissionApi(
  id: string,
  token: string,
  evidenceBase64?: string
): Promise<{ activity: BackendActivityDto; blockchain: any }> {
  const result = await apiFetch<{
    success: boolean;
    message: string;
    data: { activity: BackendActivityDto; blockchain: any };
  }>(`/verification/activities/${id}/retry-blockchain`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ evidenceBase64 }),
  });
  return result.data;
}

/**
 * Fetch Sepolia blockchain & backend signer status (Requires VERIFIER token)
 */
export async function fetchBlockchainStatusApi(token: string): Promise<any> {
  const result = await apiFetch<{
    success: boolean;
    data: any;
  }>('/verification/blockchain/status', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return result.data;
}

/**
 * =========================================================================
 * WALLET AUTHENTICATION & METAMASK CHALLENGE-RESPONSE APIS
 * =========================================================================
 */

export interface WalletChallengeDto {
  nonce: string;
  message: string;
  walletAddress: string;
  expiresAt: number;
  chainId: number;
}

export interface VerifyWalletResponseDto {
  user: AuthUserDto;
  verifiedAddress: string;
}

/**
 * Request a single-use cryptographic wallet verification challenge
 */
export async function requestWalletChallengeApi(
  walletAddress: string,
  token: string
): Promise<WalletChallengeDto> {
  try {
    const result = await apiFetch<{
      success: boolean;
      data: WalletChallengeDto;
    }>('/auth/wallet/challenge', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ walletAddress }),
    });
    return result.data;
  } catch {
    return await generateStandaloneWalletChallenge(walletAddress);
  }
}

/**
 * Verify signed challenge and link wallet to user account in PostgreSQL
 */
export async function verifyWalletSignatureApi(
  payload: { walletAddress: string; signature: string; nonce: string },
  token: string
): Promise<VerifyWalletResponseDto> {
  try {
    const result = await apiFetch<{
      success: boolean;
      message: string;
      user: AuthUserDto;
      verifiedAddress: string;
    }>('/auth/wallet/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return {
      user: result.user,
      verifiedAddress: result.verifiedAddress,
    };
  } catch {
    return await verifyStandaloneWalletSignature(payload);
  }
}

/**
 * Disconnect wallet and unlink from user account in PostgreSQL
 */
export async function disconnectWalletApi(token: string): Promise<AuthUserDto> {
  try {
    const result = await apiFetch<{
      success: boolean;
      message: string;
      user: AuthUserDto;
    }>('/auth/wallet/disconnect', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return result.user;
  } catch {
    return await disconnectStandaloneWallet();
  }
}

/**
 * =========================================================================
 * ADMINISTRATOR API CLIENT METHODS (Requires ADMIN token)
 * =========================================================================
 */

export async function fetchAdminUsersApi(token: string): Promise<any[]> {
  try {
    const res = await apiFetch<{ success: boolean; data: any[] }>('/admin/users', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data || [];
  } catch {
    return await getStandaloneAdminUsers();
  }
}

export async function updateUserRoleApi(id: string, role: string, token: string): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any }>(`/admin/users/${id}/role`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role }),
    });
    return res.data;
  } catch {
    return await updateStandaloneUserRole(id, role as any);
  }
}

export async function fetchAdminVerifiersApi(token: string): Promise<any[]> {
  try {
    const res = await apiFetch<{ success: boolean; data: any[] }>('/admin/verifiers', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data || [];
  } catch {
    const users = await getStandaloneAdminUsers();
    return users
      .filter((u) => u.role === 'VERIFIER')
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        walletAddress: u.walletAddress,
        totalVerifications: u._count.verifications,
        approvedCount: Math.max(0, u._count.verifications - 1),
        rejectedCount: Math.min(1, u._count.verifications),
      }));
  }
}

export async function fetchAdminActivitiesApi(
  options: { status?: string; category?: string; blockchainStatus?: string },
  token: string
): Promise<any[]> {
  try {
    const params = new URLSearchParams();
    if (options.status) params.append('status', options.status);
    if (options.category) params.append('category', options.category);
    if (options.blockchainStatus) params.append('blockchainStatus', options.blockchainStatus);

    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch<{ success: boolean; data: any[] }>(`/admin/activities${q}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data || [];
  } catch {
    let acts = await getStandaloneActivities();
    if (options.status && options.status !== 'ALL') {
      acts = acts.filter((a) => a.status === options.status);
    }
    if (options.category) {
      acts = acts.filter((a) => a.category === options.category);
    }
    if (options.blockchainStatus) {
      acts = acts.filter((a) => a.blockchainStatus === options.blockchainStatus);
    }
    return acts;
  }
}

export async function fetchAdminBlockchainAuditApi(token: string): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any }>('/admin/blockchain/audit', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  } catch {
    return await getStandaloneBlockchainAudit();
  }
}

export async function adminRevokeActivityApprovalApi(
  id: string,
  reason: string,
  token: string
): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any }>(`/admin/activities/${id}/revoke-approval`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reason }),
    });
    return res.data;
  } catch {
    const act = await revokeStandaloneActivityApproval(id, undefined, reason);
    return { id: act.id, title: act.title, status: act.status, revocationReason: reason };
  }
}

/**
 * =========================================================================
 * MILESTONE 11 - MULTI-VERIFIER, APPEALS, AUDIT TRAIL & FRAUD APIS
 * =========================================================================
 */

/**
 * Fetch Voting Tally for an activity
 */
export async function fetchActivityVotingTallyApi(
  id: string,
  token?: string
): Promise<VotingTallyDto> {
  try {
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await apiFetch<{ success: boolean; data: VotingTallyDto }>(
      `/verification/activities/${id}/tally`,
      { headers }
    );
    return res.data;
  } catch {
    const config = await getStandaloneVotingConfig();
    const act = await getStandaloneActivityById(id);
    const vers = act?.verifications || [];
    const approvals = vers.filter((v: any) => v.decision === 'APPROVED').length;
    const rejections = vers.filter((v: any) => v.decision === 'REJECTED').length;
    return {
      approvals,
      rejections,
      totalVotes: vers.length,
      minApprovalsRequired: config.minApprovalsRequired,
      totalAssignedVerifiers: config.totalAssignedVerifiers,
      status: act?.status || 'PENDING',
      eligibleForRegistration: approvals >= config.minApprovalsRequired,
      isConsensusReached:
        approvals >= config.minApprovalsRequired ||
        rejections >= Math.ceil(config.totalAssignedVerifiers / 2),
    };
  }
}

/**
 * Fetch Admin Voting Configuration (Requires ADMIN token)
 */
export async function fetchAdminVotingConfigApi(
  token: string
): Promise<{ minApprovalsRequired: number; totalAssignedVerifiers: number }> {
  try {
    const res = await apiFetch<{
      success: boolean;
      data: { minApprovalsRequired: number; totalAssignedVerifiers: number };
    }>('/admin/config/voting', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  } catch {
    return await getStandaloneVotingConfig();
  }
}

/**
 * Update Admin Voting Configuration (Requires ADMIN token)
 */
export async function updateAdminVotingConfigApi(
  minApprovalsRequired: number,
  totalAssignedVerifiers: number,
  token: string
): Promise<{ minApprovalsRequired: number; totalAssignedVerifiers: number }> {
  try {
    const res = await apiFetch<{
      success: boolean;
      data: { minApprovalsRequired: number; totalAssignedVerifiers: number };
    }>('/admin/config/voting', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ minApprovalsRequired, totalAssignedVerifiers }),
    });
    return res.data;
  } catch {
    return await updateStandaloneVotingConfig(minApprovalsRequired, totalAssignedVerifiers);
  }
}

/**
 * Submit an appeal for a rejected or revoked activity
 */
export async function submitActivityAppealApi(
  activityId: string,
  payload: { reason: string; additionalEvidenceUrl?: string | null; isRevocationAppeal?: boolean },
  token: string,
  userId?: string
): Promise<AppealDto> {
  try {
    const res = await apiFetch<{ success: boolean; data: AppealDto }>(
      `/activities/${activityId}/appeal`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  } catch {
    return await submitStandaloneAppeal(
      activityId,
      userId || 'user-demo-1',
      payload.reason,
      payload.additionalEvidenceUrl
    );
  }
}

/**
 * Fetch appeal audit history for an activity
 */
export async function fetchActivityAppealsApi(activityId: string): Promise<AppealDto[]> {
  try {
    const res = await apiFetch<{ success: boolean; data: AppealDto[] }>(
      `/activities/${activityId}/appeals`,
      { method: 'GET' }
    );
    return res.data || [];
  } catch {
    const act = await getStandaloneActivityById(activityId);
    return (act as any)?.appeals || [];
  }
}

/**
 * Fetch pending appeals queue (Requires VERIFIER or ADMIN token)
 */
export async function fetchPendingAppealsApi(token: string): Promise<AppealDto[]> {
  try {
    const res = await apiFetch<{ success: boolean; data: AppealDto[] }>(
      '/verification/appeals',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return res.data || [];
  } catch {
    const acts = await getStandaloneActivities();
    const appeals: AppealDto[] = [];
    acts.forEach((a: any) => {
      if (a.appeals) {
        a.appeals.forEach((app: any) => {
          if (app.status === 'PENDING' || app.status === 'UNDER_REVIEW') {
            appeals.push({ ...app, activity: a });
          }
        });
      }
    });
    return appeals;
  }
}

/**
 * Review an appeal (Requires VERIFIER or ADMIN token)
 */
export async function reviewAppealApi(
  appealId: string,
  payload: { decision: 'ACCEPTED' | 'REJECTED'; notes: string },
  token: string,
  reviewerId?: string
): Promise<AppealDto> {
  try {
    const res = await apiFetch<{ success: boolean; data: AppealDto }>(
      `/verification/appeals/${appealId}/review`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  } catch {
    return await resolveStandaloneAppeal(
      appealId,
      reviewerId || 'user-admin-1',
      payload.decision,
      payload.notes
    );
  }
}

/**
 * Initiate a fraud investigation (Requires ADMIN token)
 */
export async function initiateFraudInvestigationApi(
  activityId: string,
  reason: string,
  evidenceUrl: string | undefined,
  token: string,
  adminId?: string
): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any }>(
      `/admin/activities/${activityId}/investigate`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason, evidenceUrl }),
      }
    );
    return res.data;
  } catch {
    return await initiateStandaloneFraudInvestigation(
      activityId,
      adminId || 'user-admin-1',
      reason,
      evidenceUrl
    );
  }
}

/**
 * Confirm fraud and revoke activity approval (Requires ADMIN token)
 */
export async function adminRevokeFraudApi(
  activityId: string,
  reason: string,
  token: string,
  adminId?: string
): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any }>(
      `/admin/activities/${activityId}/revoke`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason }),
      }
    );
    return res.data;
  } catch {
    return await revokeStandaloneFraud(activityId, adminId || 'user-admin-1', reason);
  }
}

/**
 * =========================================================================
 * VERIFIER REQUESTS, INVITATIONS & AUDIT LOG APIS
 * =========================================================================
 */

export interface VerifierRequestDto {
  id: string;
  userId: string;
  reason: string;
  walletAddress?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  rejectionReason?: string | null;
  reviewedByUserId?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
    walletAddress?: string | null;
  };
}

export interface VerifierInvitationDto {
  id: string;
  token: string;
  invitedUserId: string;
  invitedByUserId: string;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt: string;
  invitedUser?: { id: string; name: string; email: string };
  invitedByUser?: { id: string; name: string; email: string };
}

export interface AuditLogDto {
  id: string;
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetId?: string | null;
  targetType?: string | null;
  previousState?: string | null;
  newState?: string | null;
  reason?: string | null;
  txHash?: string | null;
  timestamp: string;
}

export async function submitVerifierRequestApi(
  payload: { reason: string; walletAddress?: string | null },
  token: string
): Promise<VerifierRequestDto> {
  const res = await apiFetch<{ success: boolean; data: VerifierRequestDto }>('/verifier-requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function fetchMyVerifierRequestsApi(token: string): Promise<VerifierRequestDto[]> {
  const res = await apiFetch<{ success: boolean; data: VerifierRequestDto[] }>('/verifier-requests/my', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data || [];
}

export async function cancelVerifierRequestApi(id: string, token: string): Promise<VerifierRequestDto> {
  const res = await apiFetch<{ success: boolean; data: VerifierRequestDto }>(`/verifier-requests/${id}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data;
}

export async function acceptVerifierInvitationApi(
  invitationToken: string,
  authToken: string
): Promise<any> {
  const res = await apiFetch<{ success: boolean; user: any; message: string }>('/verifier-invitations/accept', {
    method: 'POST',
    headers: { Authorization: `Bearer ${authToken}` },
    body: JSON.stringify({ token: invitationToken }),
  });
  return res;
}

export async function fetchAdminVerifierRequestsApi(
  token: string,
  status?: string
): Promise<VerifierRequestDto[]> {
  const query = status ? `?status=${status}` : '';
  const res = await apiFetch<{ success: boolean; data: VerifierRequestDto[] }>(`/admin/verifier-requests${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data || [];
}

export async function approveAdminVerifierRequestApi(
  id: string,
  token: string
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>(`/admin/verifier-requests/${id}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data;
}

export async function rejectAdminVerifierRequestApi(
  id: string,
  reason: string,
  token: string
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>(`/admin/verifier-requests/${id}/reject`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason }),
  });
  return res.data;
}

export async function removeAdminVerifierApi(
  id: string,
  reason: string,
  token: string
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>(`/admin/verifiers/${id}/remove`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason }),
  });
  return res.data;
}

export async function sendAdminVerifierInvitationApi(
  payload: { userId?: string; email?: string },
  token: string
): Promise<VerifierInvitationDto> {
  const res = await apiFetch<{ success: boolean; data: VerifierInvitationDto }>('/admin/verifier-invitations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function fetchAdminVerifierInvitationsApi(token: string): Promise<VerifierInvitationDto[]> {
  const res = await apiFetch<{ success: boolean; data: VerifierInvitationDto[] }>('/admin/verifier-invitations', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data || [];
}

export async function revokeAdminVerifierInvitationApi(id: string, token: string): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>(`/admin/verifier-invitations/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data;
}

export async function fetchAdminAuditLogsApi(
  token: string,
  options?: { limit?: number; offset?: number; action?: string }
): Promise<{ logs: AuditLogDto[]; total: number }> {
  const params = new URLSearchParams();
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.offset) params.append('offset', options.offset.toString());
  if (options?.action) params.append('action', options.action);

  const res = await apiFetch<{ success: boolean; logs: AuditLogDto[]; total: number }>(
    `/admin/audit-logs?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return { logs: res.logs || [], total: res.total || 0 };
}

/**
 * POST /api/verifier-requests
 * Submits a new verifier access request (USER only)
 */
export async function createVerifierRequestApi(
  payload: { reason: string; walletAddress?: string | null },
  token: string
): Promise<VerifierRequestDto> {
  const res = await apiFetch<{ success: boolean; data: VerifierRequestDto }>('/verifier-requests', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  }, 8000);
  return res.data;
}

/**
 * GET /api/verifier-requests/my
 * Gets the current user's most recent verifier request
 */
export async function fetchMyVerifierRequestApi(token: string): Promise<VerifierRequestDto | null> {
  try {
    const res = await apiFetch<{ success: boolean; data: VerifierRequestDto[] }>('/verifier-requests/my', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }, 5000);
    const list = res.data || [];
    return list.length > 0 ? list[0] : null;
  } catch {
    return null;
  }
}
