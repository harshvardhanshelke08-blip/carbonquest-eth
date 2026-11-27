# 🏛️ CarbonQuest System Architecture & Technical Design

This document details the multi-tiered architecture of CarbonQuest, explaining data flow, cryptographic verification, security boundaries, and the separation of concerns between relational persistence and decentralized blockchain anchoring.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph MobileClient ["📱 Mobile Client (React Native / Expo)"]
        UI_Dash["User Dashboard & Activity Feed"]
        UI_Submit["Submission Form (Photo Evidence)"]
        UI_History["Activity History & Impact Ledger"]
        UI_Verifier["Verifier Review Portal"]
        UI_Admin["Admin Operations Console"]
        UI_Wallet["MetaMask EVM & Web3 Ledger"]
        State_Sync["Offline-First State & Storage"]
    end

    subgraph BackendAPI ["⚙️ Backend REST API (Node.js / Express / TypeScript)"]
        Auth_JWT["JWT & RBAC Middleware\n(USER vs VERIFIER vs ADMIN)"]
        Act_Ctrl["Activity Controller\n(Zod Validation & Evidence Hashing)"]
        Ver_Ctrl["Verification Controller\n(Two-Phase Audit Logic)"]
        Admin_Ctrl["Admin Controller\n(User/Role & Revocation Ops)"]
        Wallet_Ctrl["Wallet Challenge Controller\n(EIP-4361 Nonce Auth)"]
        Hasher["Keccak-256 Evidence Hasher\n(Raw Binary Bytes)"]
        Eth_Service["Blockchain Service\n(Ethers v6 / RPC Manager)"]
    end

    subgraph RelationalDB ["🗄️ Relational Persistence (PostgreSQL 16 / Prisma)"]
        T_Users[("User Table\n(Roles: USER, VERIFIER, ADMIN)")]
        T_Activities[("Activity Table\n(16+ Preserved Records)")]
        T_Verifications[("Verification Audit Ledger\n(Decisions & Remarks)")]
        T_Blockchain[("Blockchain Audit Fields\n(TxHash, Block, Status)")]
    end

    subgraph EthereumSepolia ["⛓️ Blockchain Layer (Ethereum Sepolia - Chain ID: 11155111)"]
        SmartContract["CarbonQuestRegistry.sol\n(0xA7Aea333...Eea18)"]
        Role_Admin["DEFAULT_ADMIN_ROLE\n(Deployer: 0x2164...313b)"]
        Role_Verifier["VERIFIER_ROLE\n(Backend Signer: 0xa323...3Dfc)"]
    end

    %% Interactions
    UI_Submit -->|"1. Submit Activity + Raw Photo"| Act_Ctrl
    UI_Dash <-->|"Read Feed & Stats"| Act_Ctrl
    UI_History <-->|"Audit History & Filter Tabs"| Act_Ctrl
    UI_Verifier -->|"2. Audit & Approve / Reject"| Ver_Ctrl
    UI_Admin -->|"3. Role Management & Revoke"| Admin_Ctrl
    UI_Wallet <-->|"4. Connect & Challenge Sign"| Wallet_Ctrl

    Act_Ctrl --> Auth_JWT
    Ver_Ctrl --> Auth_JWT
    Admin_Ctrl --> Auth_JWT
    Wallet_Ctrl --> Auth_JWT

    Act_Ctrl -->|"Persist Record (PENDING)"| T_Activities
    Ver_Ctrl -->|"Phase 1: Update Status (APPROVED / REJECTED)"| T_Verifications
    Ver_Ctrl -->|"Atomic Update"| T_Activities
    Admin_Ctrl -->|"Promote/Demote & Revoke"| T_Users
    Admin_Ctrl -->|"Revoke Activity (REJECTED)"| T_Activities

    Ver_Ctrl -->|"Phase 2: Extract Binary Bytes"| Hasher
    Hasher -->|"Hash (bytes32)"| Eth_Service

    Eth_Service -->|"Sign & Submit Tx"| SmartContract
    Eth_Service -->|"Record TxHash & Block"| T_Blockchain

    Role_Admin -.->|"Authorize / Revoke Verifier"| SmartContract
    Role_Admin -.->|"revokeActivityApproval()"| SmartContract
    Role_Verifier -.->|"recordApprovedActivity()"| SmartContract
```

---

## 2. Component Breakdown

### 2.1 Cross-Platform Mobile Client (`app/`, `components/`)
- **Framework**: React Native 0.74 managed via Expo SDK 51 and Expo Router v3.
- **Responsive System**: Custom `useResponsive` hook providing dynamic scaling (`moderateScale`), tablet grid support, and safe max-width containers.
- **Dynamic Network Resolution**: `getApiBaseUrl()` in `services/api.ts` automatically falls back to the local Mac Wi-Fi LAN IP (`http://192.168.0.105:5001/api`) while prioritizing `EXPO_PUBLIC_API_URL`. Prevents `localhost` failures on physical Android and iOS devices.
- **Resilient Offline Cache**: Uses AsyncStorage to cache activities locally when the device loses network connectivity, seamlessly synchronizing when reconnected.

### 2.2 Node.js & Express REST Backend (`backend/src/`)
- **Port**: `5001`
- **Controller Architecture**:
  - `auth.controller.ts`: Handles registration, login with bcrypt password comparison, single-use nonce cryptographic challenges, and generates signed JWTs containing user ID, email, and role.
  - `activity.controller.ts`: Validates incoming green activities with Zod schemas, extracts binary evidence, computes Keccak-256 evidence and category hashes, and saves records with initial status `PENDING`.
  - `verification.controller.ts`: Manages the verification queue, enforces role authorization (`VERIFIER`), logs atomic audit history, and manages the two-phase blockchain anchoring flow.
  - `admin.controller.ts`: Protected by `Role.ADMIN`. Allows role promotion/demotion, verifier auditing, global activity tracking, blockchain audit, and administrative activity revocation with mandatory reason.
- **Input Sanitization**: Rejects malicious inputs, guards against local device file URIs (`file://`, `content://`) posing as remote evidence URLs.

### 2.3 PostgreSQL & Prisma ORM (`backend/prisma/`)
- **Container**: `carbonquest-postgres` (PostgreSQL 16 Alpine running on port `5432`).
- **Data Integrity**: Enforces foreign key constraints between `User`, `Activity`, and `Verification`.
- **Blockchain Schema Integration**:
  ```prisma
  enum BlockchainStatus {
    NOT_SUBMITTED
    PENDING
    CONFIRMED
    FAILED
  }
  ```
  The `Activity` table includes 9 dedicated blockchain audit fields:
  - `blockchainStatus`: Tracks lifecycle state (`NOT_SUBMITTED` -> `PENDING` -> `CONFIRMED` / `FAILED`).
  - `onChainActivityId`: Unique Keccak-256 hash of the activity UUID (`bytes32`).
  - `evidenceHash`: Unique Keccak-256 hash of raw binary photo bytes (`bytes32`).
  - `categoryHash`: Deterministic hash of category string (`bytes32`).
  - `transactionHash`: Sepolia transaction receipt hash (Unique).
  - `contractAddress`: Verified contract address (`0xA7Aea...Eea18`).
  - `chainId`: Sepolia network ID (`11155111`).
  - `blockNumber`: Mined block height.
  - `blockchainSubmittedAt` & `blockchainConfirmedAt`: Timestamps for audit trails.
  - `blockchainError`: Detailed failure message for diagnostics and retry.

---

## 3. Cryptographic Verification & Evidence Hashing Model

To achieve trust without violating user privacy or paying prohibitive gas fees to store high-resolution images on Ethereum, CarbonQuest employs **Keccak-256 raw binary evidence hashing**.

```
Candidate Evidence Photo (JPEG / PNG / Buffer)
                     │
                     ▼
      [ Raw Binary Byte Stream ]  <--- NEVER hashes file paths or URLs!
                     │
                     ▼
             keccak256(bytes)
                     │
                     ▼
      0x4a7e81...b2f9  (32-byte hash)
                     │
                     ▼
   Stored in CarbonQuestRegistry on-chain
```

### Deterministic Transformation Rules:
1. **Activity Identifier**: `keccak256(toUtf8Bytes(activity.id))` -> Produces a unique `bytes32` identifier anchored to the off-chain UUID.
2. **Category Hash**: `keccak256(toUtf8Bytes(activity.category.trim().toLowerCase()))` -> Standardized categorization.
3. **Evidence Hash**:
   - For binary uploads / base64 data URIs: Decodes raw binary buffer and runs `keccak256(buffer)`.
   - Rejects empty buffers (`0x` or 0-length).
   - Rejects local device paths (`file://...`) from being hashed as URLs.

---

## 4. Two-Phase Audit & Verification Workflow

A fundamental principle in CarbonQuest is the **strict decoupling of relational audit decisions from blockchain transaction lifecycle**.

```
[Verifier clicks "Approve Activity"]
                │
                ▼
  Phase 1: Relational Persistence (Atomic)
  - Activity status set to "APPROVED" in PostgreSQL
  - Verification audit log created with auditor ID & remarks
  - Status immediately returned to client (sub-second response)
                │
                ▼
  Phase 2: Asynchronous On-Chain Anchoring
  - Extract binary bytes & compute Keccak-256 hashes
  - Check backend signer status & on-chain authorization
  - Submit `recordApprovedActivity()` to Sepolia
  - Wait for block receipt (1 confirmation)
                │
        ┌───────┴───────┐
        ▼               ▼
  [Success: 200 OK]    [Network Delay / Signer Pending]
  - Status: CONFIRMED  - Status: FAILED / PENDING
  - Save TxHash & Block- Save descriptive error note
                       - Database approval PRESERVED!
                       - Verifier can trigger safe retry
```

### Key Reliability Benefits:
- **Zero Lockup**: Verifiers are never blocked by slow Ethereum testnet block times.
- **Fault-Tolerant**: If gas fluctuates or the signer wallet requires authorization, the green activity's approved status in PostgreSQL is never rolled back or lost.
- **Idempotency**: Retrying an already confirmed activity returns the existing confirmation without double-spending gas.

---

## 5. Security & Role-Based Access Control (RBAC)

CarbonQuest implements defense-in-depth across three separate security boundaries:

| Dimension | Application Tier (Client) | API Tier (Express) | Blockchain Tier (Solidity) |
|---|---|---|---|
| **Identity** | Stored JWT in AsyncStorage | Verified JWT via `authenticateToken` | Cryptographic public key (Wallet address) |
| **Permissions** | Conditional UI (Verifier & Admin consoles hidden for USER) | Middleware `requireRole(Role.VERIFIER)` & `requireRole(Role.ADMIN)` | `hasRole(VERIFIER_ROLE, msg.sender)` & `hasRole(DEFAULT_ADMIN_ROLE, msg.sender)` |
| **Tamper Proof** | Local optimistic updates validated on next sync | Transactional database queries via Prisma | Cryptographically signed transactions verified by EVM |
| **Secret Storage** | Zero private keys or secrets stored on mobile | `.env` on server (`BLOCKCHAIN_SIGNER_PRIVATE_KEY`) | Hardware/Key management isolated from deployer |

### Conflict of Interest Rule:
Verifiers cannot audit or approve activities that they personally submitted (`activity.userId === req.user.id`). The API rejects self-approvals with `HTTP 403 Forbidden: CANNOT_VERIFY_OWN_ACTIVITY`.

### Administrator Revocation Safeguard:
Only users with `ADMIN` role can revoke activity approvals. Revocation requires a mandatory reason (minimum 5 characters), logs an immutable entry in the `Verification` audit table with decision `REJECTED`, marks `activity.status = REJECTED`, while preserving all original submission data and Keccak-256 evidence hashes.

---

## 6. MetaMask Web3 Wallet Integration & Challenge Authentication

CarbonQuest implements the official `@metamask/connect-evm` SDK to connect user wallets securely without compromising the backend signer architecture:

```
[User taps "Connect MetaMask"]
                │
                ▼
  Step 1: Mobile Deep Link
  - Uses `createEVMClient` with `preferredOpenLink`
  - Routes connection request to MetaMask Mobile app
  - Requests accounts on Sepolia (0xaa36a7 / 11155111)
                │
                ▼
  Step 2: Nonce Challenge Request
  - Mobile client calls POST /api/auth/wallet/challenge
  - Backend generates 32-byte single-use random nonce
  - Backend formats human-readable SIWE-style challenge
                │
                ▼
  Step 3: User Personal Sign
  - MetaMask prompts user with `personal_sign` (zero gas)
  - Signature returned to mobile app
                │
                ▼
  Step 4: Backend Cryptographic Verification
  - Mobile calls POST /api/auth/wallet/verify
  - Backend runs `ethers.verifyMessage(challenge.message, signature)`
  - Asserts recovered address matches claimed address
  - Replay Guard: challenge is consumed & purged immediately
  - Conflict Guard: asserts address not owned by another account
  - Updates `user.walletAddress` in PostgreSQL
```

### Three-Tier Role Isolation:
1. **Contract Administrator (`0x2164...313b`)**: Deployer wallet holding `DEFAULT_ADMIN_ROLE`. Key isolated in `contracts/.env`.
2. **Dedicated Backend Signer (`0xa323...3Dfc`)**: Server-side signer holding `VERIFIER_ROLE`. Key isolated in `backend/.env`.
3. **User-Connected MetaMask Wallet**: User's non-custodial wallet. Never receives private keys; authenticated exclusively through signed challenges.

