# Design Document

## Overview

CarbonQuest is a three-tier decentralized platform built on Ethereum Sepolia. It converts real-world eco-actions into on-chain verifiable records through a structured two-phase audit pipeline. The system is composed of a Solidity smart contract, a Node.js/Express REST API, and a React Native/Expo mobile application. This document defines architecture, component interfaces, data models, cryptographic protocols, and correctness properties.

---

## Architecture

### Multi-Tier Topology

```
┌─────────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER                           │
│  React Native / Expo (Android API 29+, iOS 15+)                    │
│  - Expo Router (file-based navigation)                              │
│  - Bottom Tab: Home | Impact | Wallet | Profile                    │
│  - Verifier Portal / Admin Console screens                         │
│  - MetaMask deep-link via @metamask/connect-evm                    │
└──────────────────────────┬──────────────────────────────────────────┘
                           │ HTTPS REST (JWT Bearer Auth)
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        APPLICATION LAYER                            │
│  Node.js / Express API  (port 5001)                                │
│  - Auth: register, login, /me, wallet challenge/verify/disconnect  │
│  - Activities: CRUD with evidence hashing                          │
│  - Verification: approve (two-phase), reject, retry-blockchain     │
│  - Admin: role management, audit, revocation                       │
│  - Middleware: JWT auth, RBAC enforcement, Zod validation          │
└───────────────┬─────────────────────────┬───────────────────────────┘
                │ Prisma ORM              │ ethers.js v6
                ▼                         ▼
┌──────────────────────────┐  ┌──────────────────────────────────────┐
│  PostgreSQL Database     │  │  Ethereum Sepolia (Chain ID 11155111) │
│  Tables:                 │  │  CarbonQuestRegistry                 │
│  - users                 │  │  0xA7Aea333BE136163871DD2c98a0fA15e  │
│  - activities            │  │  767Eea18                            │
│  - verifications         │  │  - recordApprovedActivity()          │
│                          │  │  - revokeActivityApproval()          │
│  Enums:                  │  │  - grantRole / revokeRole            │
│  - Role                  │  │  - AccessControl (OZ 5.x)           │
│  - ActivityStatus        │  │                                      │
│  - BlockchainStatus      │  │  BackendSigner:                      │
│  - VerificationDecision  │  │  0xa32322597d3c2799df48c194077aC1C3  │
│                          │  │  93323Dfc  (holds VERIFIER_ROLE)     │
└──────────────────────────┘  └──────────────────────────────────────┘
```

### Request Lifecycle — End-to-End Flow

```
User submits activity (POST /api/activities)
  → JWT middleware validates token
  → Zod validates request body
  → EvidenceHash computed: keccak256(raw binary bytes of photo)
  → CategoryHash computed: keccak256(toUtf8Bytes(category.trim().toLowerCase()))
  → ActivityId computed: keccak256(toUtf8Bytes(uuid))
  → Activity persisted: status=PENDING, blockchainStatus=NOT_SUBMITTED

Verifier approves (POST /api/verification/activities/:id/approve)
  → Conflict-of-interest check: userId ≠ verifierId
  → Prisma $transaction (atomic):
      activity.status = APPROVED
      activity.blockchainStatus = PENDING
      verification record created
  → Blockchain service called asynchronously:
      blockchainService.recordApprovedActivity(activityId, evidenceHash, categoryHash, submitterAddress)
  → On success:
      blockchainStatus = CONFIRMED
      transactionHash, blockNumber, contractAddress, chainId, confirmedAt stored
  → On failure:
      blockchainStatus = FAILED, blockchainError stored
      database APPROVED status is preserved (two-phase isolation)

User views on-chain proof
  → GET /api/activities/:id returns full record
  → Frontend shows Etherscan link: https://sepolia.etherscan.io/tx/{txHash}
```

---

## Components and Interfaces

### Smart Contract Component

The `CarbonQuestRegistry` Solidity contract is the on-chain anchor point. It exposes `recordApprovedActivity` (callable by `VERIFIER_ROLE`) and `revokeActivityApproval` (callable by `DEFAULT_ADMIN_ROLE`). It inherits OpenZeppelin `AccessControl` v5 for role management and emits `ActivityRecorded` and `ActivityRevoked` events on every state change.

### Backend API Component

The Express application mounts five route groups: `auth`, `activities`, `verification`, `admin`, and `health`. Each route group delegates to a controller, which coordinates Prisma ORM for PostgreSQL and the `blockchainService` for Sepolia. Zod schemas enforce request shape at every endpoint entry point, and two middleware layers (`requireAuth`, `requireRole`) enforce JWT authentication and RBAC before any controller logic executes.

### Frontend Application Component

The React Native/Expo app uses Expo Router for file-based navigation with a bottom tab layout (Home, Impact, Wallet, Profile) and modal screens (submit-activity, verifier-portal, admin-portal). Data fetching is centralized in custom hooks (`useActivities`, `useWallet`, `useTheme`). The `useWallet` hook manages the full MetaMask deep-link → SIWE challenge → verify flow. Design tokens in `constants/` are shared across all screens.

### Blockchain Service Component

`blockchainService` is a singleton instantiated at server startup. It holds an `ethers.Wallet` (BackendSigner private key from env) connected to a `JsonRpcProvider` (Sepolia RPC URL). It calls `recordApprovedActivity` on the registry contract and waits for one confirmation before resolving. It exposes `checkSignerStatus` for the admin audit endpoint.

### Evidence Hasher Component

`evidenceHasher.ts` contains four pure (or async-I/O) functions: `hashActivityId`, `hashEvidenceBytes`, `hashCategory`, and `extractRawEvidenceBytes`. These are the sole location where keccak256 hashing logic lives, ensuring consistent computation across approval and retry flows.

---

## Smart Contract Design

### CarbonQuestRegistry.sol

**Inheritance:** `AccessControl` (OpenZeppelin 5.x)

**Roles:**
- `DEFAULT_ADMIN_ROLE` — Deployer `0x21645a744D4cdacE2946B6047c2Acf2bd216313b`
- `VERIFIER_ROLE` — BackendSigner `0xa32322597d3c2799df48c194077aC1C393323Dfc`

**State:**

```solidity
bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");

struct ActivityRecord {
    bytes32 activityId;      // keccak256 of activity UUID
    bytes32 evidenceHash;    // keccak256 of raw photo bytes
    bytes32 categoryHash;    // keccak256 of normalized category
    address submitter;       // user wallet address (optional, 0x0 if unlinked)
    uint256 timestamp;       // block.timestamp at recording
    bool isRevoked;          // revocation flag
}

mapping(bytes32 => ActivityRecord) public activities;
bytes32[] public activityIds;
```

**Functions:**

```solidity
function recordApprovedActivity(
    bytes32 activityId,
    bytes32 evidenceHash,
    bytes32 categoryHash,
    address submitter
) external onlyRole(VERIFIER_ROLE)

function revokeActivityApproval(
    bytes32 activityId,
    string calldata reason
) external onlyRole(DEFAULT_ADMIN_ROLE)

function isVerifier(address account) external view returns (bool)
function getActivity(bytes32 activityId) external view returns (ActivityRecord memory)
function getTotalActivities() external view returns (uint256)
```

**Events:**

```solidity
event ActivityRecorded(
    bytes32 indexed activityId,
    bytes32 evidenceHash,
    bytes32 indexed categoryHash,
    address indexed submitter,
    uint256 timestamp,
    address recordedBy
);

event ActivityRevoked(
    bytes32 indexed activityId,
    string reason,
    address indexed revokedBy,
    uint256 timestamp
);
```

**Reward Amount Mapping (category → basis points):**

| Category | CO₂ Basis Points | 
|---|---|
| tree_plantation | 500 |
| solar_installation | 800 |
| cycling_commute | 100 |
| waste_recycling | 200 |
| water_conservation | 150 |
| public_transport | 120 |

These are stored as a `mapping(bytes32 => uint256) public categoryRewardBps` and emitted in `ActivityRecorded`.

### Hardhat Configuration

```typescript
// hardhat.config.ts
networks: {
  sepolia: {
    url: process.env.SEPOLIA_RPC_URL,
    accounts: [process.env.DEPLOYER_PRIVATE_KEY],
    chainId: 11155111,
  },
  mainnet: {
    url: process.env.MAINNET_RPC_URL,
    accounts: [process.env.DEPLOYER_PRIVATE_KEY],
    chainId: 1,
  }
}
solidity: {
  version: "0.8.24",
  settings: { optimizer: { enabled: true, runs: 200 } }
}
```

---

## Backend Component Design

### Directory Structure

```
backend/src/
├── config/env.ts               # Environment variable validation
├── controllers/
│   ├── auth.controller.ts      # Register, login, /me, wallet SIWE
│   ├── activity.controller.ts  # CRUD + evidence hashing
│   ├── verification.controller.ts  # Two-phase approve/reject/retry
│   └── admin.controller.ts     # Role management, audit, revocation
├── services/
│   ├── blockchain.service.ts   # ethers.js Sepolia signer & contract calls
│   └── evidenceHasher.ts       # extractRawEvidenceBytes, hashActivityId,
│                               # hashEvidenceBytes, hashCategory
├── middleware/
│   ├── auth.ts                 # JWT validation & req.user injection
│   └── errorHandler.ts         # Centralized Zod/Prisma error mapping
├── routes/
│   ├── auth.routes.ts
│   ├── activity.routes.ts
│   ├── verification.routes.ts
│   └── admin.routes.ts
└── db/prisma.ts                # Singleton Prisma client
```

### Blockchain Service Interface

```typescript
interface BlockchainService {
  recordApprovedActivity(params: {
    activityId: string;      // UUID string
    evidenceBytes: Buffer;   // raw binary photo bytes
    category: string;        // raw category string
  }): Promise<BlockchainResult>;

  checkSignerStatus(): Promise<{
    contractAddress: string;
    chainId: number;
    signerAddress: string;
    signerBalance: string;
    isAuthorized: boolean;
    network: string;
  }>;
}

interface BlockchainResult {
  success: boolean;
  transactionHash?: string;
  blockNumber?: number;
  contractAddress?: string;
  chainId?: number;
  confirmedAt?: Date;
  onChainActivityId?: string;
  evidenceHash?: string;
  categoryHash?: string;
  error?: string;
}
```

### Evidence Hasher Interface

```typescript
// Pure deterministic functions — no I/O
function hashActivityId(uuid: string): string;
  // keccak256(toUtf8Bytes(uuid))

function hashEvidenceBytes(buffer: Buffer): string;
  // keccak256(buffer)

function hashCategory(category: string): string;
  // keccak256(toUtf8Bytes(category.trim().toLowerCase()))

async function extractRawEvidenceBytes(source: string): Promise<Buffer>;
  // Handles: base64 data URI, base64 raw string, HTTP/HTTPS URL fetch
  // Throws: Error if source is a local path (file://, content://) or empty
```

### Authentication Middleware

```typescript
// middleware/auth.ts
export function requireAuth(req: Request, res: Response, next: NextFunction): void;
// Validates Authorization: Bearer <token>
// Injects req.user: { id, email, name, role }
// Returns HTTP 401 for missing/invalid/expired tokens

export function requireRole(...roles: Role[]):
  (req: Request, res: Response, next: NextFunction) => void;
// Returns HTTP 403 if req.user.role is not in allowed roles
```

### RBAC Enforcement Matrix

| Endpoint | USER | VERIFIER | ADMIN |
|---|---|---|---|
| POST /api/auth/register | ✓ (public) | ✓ | ✓ |
| POST /api/auth/login | ✓ (public) | ✓ | ✓ |
| GET /api/auth/me | ✓ | ✓ | ✓ |
| POST /api/activities | ✓ | ✓ | ✓ |
| GET /api/activities | ✓ | ✓ | ✓ |
| POST /api/verification/activities/:id/approve | ✗ | ✓ | ✓ |
| POST /api/verification/activities/:id/reject | ✗ | ✓ | ✓ |
| POST /api/verification/activities/:id/retry-blockchain | ✗ | ✓ | ✓ |
| GET /api/verification/stats | ✗ | ✓ | ✓ |
| PATCH /api/admin/users/:id/role | ✗ | ✗ | ✓ |
| POST /api/admin/activities/:id/revoke-approval | ✗ | ✗ | ✓ |
| GET /api/admin/blockchain/audit | ✗ | ✗ | ✓ |
| GET /api/admin/verifiers | ✗ | ✗ | ✓ |

### Wallet Challenge Protocol (SIWE-style)

```
1. POST /api/auth/wallet/challenge
   Input:  { walletAddress: "0x..." }
   Server: nonce = crypto.randomBytes(32).toString('hex')
           expiresAt = now + 10 minutes
           Store: Map<nonce, { userId, walletAddress, nonce, message, expiresAt, used: false }>
   Output: { nonce, message, expiresAt, chainId: 11155111 }

2. Client signs message via MetaMask personal_sign

3. POST /api/auth/wallet/verify
   Input:  { walletAddress, signature, nonce }
   Server: challenge = challengeMap.get(nonce)
           Assert: challenge.used === false → consume immediately
           Assert: Date.now() < challenge.expiresAt
           Assert: challenge.walletAddress === walletAddress
           recovered = ethers.verifyMessage(challenge.message, signature)
           Assert: recovered.toLowerCase() === walletAddress.toLowerCase()
           prisma.user.update({ walletAddress: checksummedAddress })
   Output: { success: true, user }
```

---

## Frontend Component Design

### Navigation Structure (Expo Router)

```
app/
├── _layout.tsx          # Root layout: ThemeProvider, AuthProvider
├── login.tsx            # Login + 3 demo quick-login buttons
├── register.tsx         # Registration form
├── submit-activity.tsx  # Activity submission form + camera/gallery
├── verifier-portal.tsx  # Verifier review queue (VERIFIER/ADMIN only)
├── admin-portal.tsx     # Role management, audit panel (ADMIN only)
└── (tabs)/
    ├── _layout.tsx      # Bottom tab config
    ├── index.tsx        # Home dashboard: stats, recent activities
    ├── impact.tsx       # Activity history with filter tabs
    ├── wallet.tsx       # Web3 panel: contract info, MetaMask connect
    └── profile.tsx      # User profile, role switcher, settings
```

### Key Custom Hooks

```typescript
// hooks/useActivities.ts
interface UseActivitiesReturn {
  activities: DashboardActivity[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  backendConnected: boolean;
  activeApiUrl: string;
  refreshActivities: () => void;
}

// hooks/useWallet.ts
type WalletStatus = 'DISCONNECTED' | 'CONNECTING' | 'WRONG_NETWORK' | 'SIGNING' | 'CONNECTED';
interface UseWalletReturn {
  walletAddress: string | null;
  status: WalletStatus;
  isSepolia: boolean;
  isVerifiedOnBackend: boolean;
  connectWallet: () => Promise<void>;
  connectDemoWallet: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  switchNetworkToSepolia: () => Promise<void>;
}

// hooks/useTheme.ts
interface UseThemeReturn {
  theme: ThemeColors;
  isDark: boolean;
  toggleTheme: () => void;
}

// hooks/useResponsive.ts
interface UseResponsiveReturn {
  moderateScale: (size: number) => number;
  screenWidth: number;
  screenHeight: number;
}
```

### Design Token Constants

```typescript
// constants/colors.ts
export const lightTheme: ThemeColors = {
  primary: '#10B981',         // eco green
  primaryDark: '#059669',
  background: '#F9FAFB',
  surface: '#FFFFFF',
  surfaceElevated: '#F3F4F6',
  text: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  textInverse: '#FFFFFF',
  border: '#E5E7EB',
  borderLight: '#F3F4F6',
  status: {
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
  },
};
// darkTheme mirrors with inverted surfaces
```

### Activity Category Icons

| Category | Icon | CO₂ Label |
|---|---|---|
| tree_plantation | leaf | kg CO₂e |
| solar_installation | sunny | kWh saved |
| cycling_commute | bicycle | g CO₂e/km |
| waste_recycling | trash | kg diverted |
| water_conservation | water | L saved |
| public_transport | bus | g CO₂e |

---

## Data Models

### Activity Lifecycle State Machine

```
NOT_SUBMITTED (initial)
      │
      │ POST /api/activities
      ▼
  PENDING (status)
  NOT_SUBMITTED (blockchainStatus)
      │
      ├── Verifier rejects ──────────────────────► REJECTED / NOT_SUBMITTED
      │
      └── Verifier approves ──────────────────────► APPROVED / PENDING
                                                        │
                                      Blockchain call ──┤
                                                        │
                                      ┌─────────────────┤
                                      ▼                 ▼
                               APPROVED/CONFIRMED  APPROVED/FAILED
                                                        │
                                                retry ──┤
                                                        │
                                              ┌─────────┤
                                              ▼         ▼
                                       APPROVED/    APPROVED/
                                       CONFIRMED    FAILED
```

### PostgreSQL Schema Key Constraints

| Table | Unique Fields | Indexes |
|---|---|---|
| users | email, walletAddress | email, walletAddress, role |
| activities | onChainActivityId, transactionHash | userId, category, status, createdAt, blockchainStatus, onChainActivityId, transactionHash |
| verifications | — | activityId, verifierId |

### JWT Payload Structure

```typescript
interface JWTPayload {
  id: string;       // user UUID
  email: string;
  name: string;
  role: 'USER' | 'VERIFIER' | 'ADMIN';
  iat: number;
  exp: number;
}
```

---

## Cryptographic Evidence Hashing Model

Evidence integrity is enforced through a deterministic three-hash scheme stored both in PostgreSQL and on-chain:

```
Photo bytes (Buffer)        UUID string              Category string
      │                          │                        │
      ▼                          ▼                        ▼
keccak256(buffer)      keccak256(toUtf8Bytes(uuid))  keccak256(toUtf8Bytes(
      │                          │                    category.trim().toLowerCase()))
      │                          │                        │
   evidenceHash             onChainActivityId         categoryHash
      │                          │                        │
      └──────────────────────────┴────────────────────────┘
                                 │
                    recordApprovedActivity(
                        onChainActivityId,
                        evidenceHash,
                        categoryHash,
                        submitter
                    ) → emits ActivityRecorded event
```

**Security properties:**
- Raw binary bytes are hashed, not URLs or file paths, preventing hash spoofing with accessible URLs.
- Category normalization (`trim().toLowerCase()`) is idempotent: applying it multiple times produces the same hash.
- Activity ID hashing decouples the UUID from any database-specific identity.

---

## Error Handling

### Backend Error Response Format

```typescript
{
  success: false,
  error: {
    code: string;    // machine-readable error code
    message: string; // human-readable description
  }
}
```

### Error Code Catalog

| HTTP Status | Code | Trigger |
|---|---|---|
| 409 | EMAIL_ALREADY_EXISTS | Duplicate registration email |
| 401 | INVALID_CREDENTIALS | Wrong password or unknown email |
| 400 | INVALID_EVIDENCE | Empty buffer or local path in evidence |
| 403 | CANNOT_VERIFY_OWN_ACTIVITY | Verifier submitting own activity |
| 400 | REMARKS_REQUIRED | Rejection remarks < 5 characters |
| 400 | CANNOT_DEMOTE_SOLE_ADMIN | Demotion of last admin |
| 400 | REASON_REQUIRED | Revocation reason < 5 characters |
| 401 | SIGNATURE_INVALID | SIWE recovery mismatch / expired / replayed nonce |
| 409 | WALLET_ALREADY_LINKED | Wallet address belongs to another user |
| 404 | ACTIVITY_NOT_FOUND | Unknown activity ID |
| 400 | ACTIVITY_NOT_PENDING | Approval attempt on non-PENDING activity |
| 409 | ACTIVITY_ALREADY_REVIEWED | Double-decision attempt |

### Smart Contract Errors

- `AccessControl.AccessControlUnauthorizedAccount(address, bytes32)` — emitted by OpenZeppelin when RBAC check fails; this is the standard revert on unauthorized `recordApprovedActivity` or `revokeActivityApproval` calls.

---

## Testing Strategy

### Smart Contract Tests (Hardhat, 33 tests)

**Test categories:**

1. **Role management** — `grantRole`, `revokeRole`, `hasRole`, `isVerifier` behavior
2. **recordApprovedActivity** — authorized verifier succeeds, unauthorized reverts, event fields correct, duplicate ID handling
3. **revokeActivityApproval** — admin succeeds, non-admin reverts, revoked flag set, event emitted
4. **Event emission** — `ActivityRecorded` and `ActivityRevoked` field validation
5. **Category reward amounts** — `categoryRewardBps` returns correct values for all 6 categories
6. **Edge cases** — zero-address submitter, empty reason string, re-recording same activityId

### Backend Tests (Jest/Supertest, 18 tests)

**Test categories:**

1. **Auth** — register success, duplicate email, login success, bad password, JWT validation, /me endpoint
2. **Activity submission** — PENDING enforcement, evidence hash computation, invalid evidence rejection
3. **Verification RBAC** — USER blocked from approval endpoint, VERIFIER blocked from admin endpoint, conflict-of-interest rejection
4. **Blockchain service** — CONFIRMED activity retry returns existing record (idempotency), FAILED activity preserves APPROVED status
5. **Wallet challenge** — nonce generation, signature recovery, replay prevention, disconnect

### Frontend Testing

- **Example-based snapshot tests** for screen rendering
- **Integration tests** for API hook behavior with mock server

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: VERIFIER_ROLE Access Control

*For any* Ethereum address that does not hold `VERIFIER_ROLE` on the `CarbonQuestRegistry`, any call to `recordApprovedActivity` with any valid arguments SHALL revert with an `AccessControl` error.

**Validates: Requirements 1.4, 1.5**

---

### Property 2: DEFAULT_ADMIN_ROLE Revocation Control

*For any* Ethereum address that does not hold `DEFAULT_ADMIN_ROLE`, any call to `revokeActivityApproval` with any valid arguments SHALL revert with an `AccessControl` error.

**Validates: Requirements 1.6**

---

### Property 3: Activity Recording Event Completeness

*For any* call to `recordApprovedActivity` that succeeds (caller holds `VERIFIER_ROLE`), the contract SHALL emit exactly one `ActivityRecorded` event containing the same `activityId`, `evidenceHash`, `categoryHash`, `submitter`, and `recordedBy` values as the call arguments.

**Validates: Requirements 1.7**

---

### Property 4: Activity Revocation Event Completeness

*For any* call to `revokeActivityApproval` that succeeds (caller holds `DEFAULT_ADMIN_ROLE`), the contract SHALL emit exactly one `ActivityRevoked` event and the activity record SHALL have `isRevoked = true`.

**Validates: Requirements 1.7**

---

### Property 5: JWT Authentication Round Trip

*For any* successfully registered user, logging in with the same credentials SHALL return a JWT whose decoded payload contains the same user ID, email, and role that were assigned at registration.

**Validates: Requirements 3.1, 3.3**

---

### Property 6: JWT Validity Enforcement

*For any* request to a protected endpoint, a valid unexpired JWT SHALL be accepted and an expired or tampered JWT SHALL be rejected with HTTP 401.

**Validates: Requirements 3.5**

---

### Property 7: Activity Initial State Invariant

*For any* valid activity submission to `POST /api/activities`, the persisted Activity record SHALL always have `status = PENDING` and `blockchainStatus = NOT_SUBMITTED`, regardless of any status values present in the request body.

**Validates: Requirements 4.1, 4.5**

---

### Property 8: Evidence Hash Determinism

*For any* base64-encoded binary payload, the EvidenceHash stored in PostgreSQL SHALL equal `keccak256(Buffer.from(base64, 'base64'))`, and re-computing the hash from the same bytes SHALL always produce the same value.

**Validates: Requirements 4.2**

---

### Property 9: Category Hash Idempotence

*For any* category string `s`, computing `keccak256(toUtf8Bytes(s.trim().toLowerCase()))` SHALL produce the same result as computing it on `s.trim().toLowerCase().trim().toLowerCase()`. The normalization step is idempotent.

**Validates: Requirements 4.4**

---

### Property 10: Activity List Sort Order Invariant

*For any* set of activities returned by `GET /api/activities`, the resulting list SHALL be ordered by `createdAt` descending — no activity in the list SHALL have a `createdAt` timestamp later than the activity immediately preceding it.

**Validates: Requirements 4.6**

---

### Property 11: Conflict-of-Interest Rejection

*For any* user who submitted an activity, any attempt by that same user to approve or reject that activity (regardless of their role) SHALL be rejected with HTTP 403 and error code `CANNOT_VERIFY_OWN_ACTIVITY`.

**Validates: Requirements 5.2**

---

### Property 12: Two-Phase Audit Isolation

*For any* activity where blockchain anchoring fails after database approval, the Activity's `status` in PostgreSQL SHALL remain `APPROVED` and only `blockchainStatus` SHALL be set to `FAILED`. The database approval record is never rolled back due to a blockchain failure.

**Validates: Requirements 5.4**

---

### Property 13: Blockchain Confirmation Idempotence

*For any* activity whose `blockchainStatus` is `CONFIRMED` with a stored `transactionHash`, any call to the retry-blockchain endpoint SHALL return the existing confirmation data and SHALL NOT submit a new transaction to the network.

**Validates: Requirements 5.8**

---

### Property 14: Admin Revocation Data Preservation Invariant

*For any* activity that is revoked via `POST /api/admin/activities/:id/revoke-approval`, the original submission fields (`title`, `description`, `category`, `location`, `activityDate`, `evidenceImageUrl`, `userId`) SHALL remain unchanged in PostgreSQL after the revocation.

**Validates: Requirements 6.3**

---

### Property 15: Blockchain Audit Endpoint Completeness

*For any* call to `GET /api/admin/blockchain/audit` with a valid ADMIN JWT, the response SHALL contain all six required fields: `contractAddress`, `chainId`, `signerAddress`, `signerBalance`, `isAuthorized`, and per-status activity counts — no field SHALL be absent or null.

**Validates: Requirements 6.5**

---

### Property 16: Wallet Challenge Nonce Single-Use

*For any* nonce issued by `POST /api/auth/wallet/challenge`, submitting that nonce a second time to `POST /api/auth/wallet/verify` SHALL be rejected regardless of whether the first submission succeeded or failed — a consumed nonce can never be reused.

**Validates: Requirements 7.3, 7.4**

---

### Property 17: Wallet Signature Recovery Correctness

*For any* ECDSA signature produced by signing the challenge message with a known private key, recovering the signer address via `ethers.verifyMessage(message, signature)` SHALL produce the Ethereum address corresponding to that private key.

**Validates: Requirements 7.2**

---

### Property 18: Wallet Disconnect Clears Address

*For any* user with a linked wallet address, calling `POST /api/auth/wallet/disconnect` SHALL result in `walletAddress = null` in the user record, and a subsequent call to `GET /api/auth/me` SHALL return `walletAddress: null`.

**Validates: Requirements 7.6**
