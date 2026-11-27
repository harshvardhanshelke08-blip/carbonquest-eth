# Implementation Plan: CarbonQuest Ethereum Presentation

## Overview

Implement the full CarbonQuest eco-activity rewards platform end-to-end: Solidity smart contract on Sepolia, Node.js/Express backend with Prisma, React Native/Expo frontend, comprehensive test suites, and two academic deliverable documents. Each task builds on the previous, culminating in a wired-together, demo-ready system.

## Tasks

- [ ] 1. Smart contract — write `CarbonQuestRegistry.sol`
  - Create `contracts/contracts/CarbonQuestRegistry.sol` inheriting OpenZeppelin `AccessControl` v5
  - Define `VERIFIER_ROLE`, `ActivityRecord` struct, `activities` mapping, `activityIds` array, and `categoryRewardBps` mapping
  - Implement `recordApprovedActivity` (onlyRole VERIFIER_ROLE) and `revokeActivityApproval` (onlyRole DEFAULT_ADMIN_ROLE)
  - Implement view functions: `isVerifier`, `getActivity`, `getTotalActivities`
  - Emit `ActivityRecorded` (with `rewardBps` field) and `ActivityRevoked` events on every state change
  - Populate `categoryRewardBps` for all 6 categories in the constructor
  - _Requirements: 1.1, 1.4, 1.5, 1.6, 1.7, 2.1, 2.3_

- [ ] 2. Smart contract — Hardhat configuration and deployment scripts
  - [ ] 2.1 Create `contracts/hardhat.config.ts` with Sepolia and mainnet network entries, Solidity 0.8.24, optimizer enabled
    - Load `SEPOLIA_RPC_URL`, `MAINNET_RPC_URL`, and `DEPLOYER_PRIVATE_KEY` from environment
    - _Requirements: 2.1, 2.2_
  - [ ] 2.2 Create `contracts/scripts/deploy.ts` that deploys `CarbonQuestRegistry` and prints the contract address
    - _Requirements: 1.1, 2.2_
  - [ ] 2.3 Create `contracts/scripts/authorize-backend-signer.ts` that grants `VERIFIER_ROLE` to `0xa32322597d3c2799df48c194077aC1C393323Dfc` and verifies `isVerifier` returns `true`
    - _Requirements: 1.2, 1.3_

- [ ] 3. Smart contract — full Hardhat test suite (33 tests)
  - [ ] 3.1 Create `contracts/test/CarbonQuestRegistry.test.ts` — role management tests
    - Test `grantRole`, `revokeRole`, `hasRole`, `isVerifier` behavior (authorized and unauthorized callers)
    - _Requirements: 1.2, 1.4, 1.5_
  - [ ]* 3.2 Write property test for VERIFIER_ROLE access control (Property 1)
    - **Property 1: VERIFIER_ROLE Access Control** — any non-VERIFIER address calling `recordApprovedActivity` SHALL revert
    - **Validates: Requirements 1.4, 1.5**
  - [ ] 3.3 Add `recordApprovedActivity` tests — authorized call succeeds, event emitted with correct fields, duplicate ID handled
    - _Requirements: 1.4, 1.7_
  - [ ]* 3.4 Write property test for Activity Recording Event Completeness (Property 3)
    - **Property 3: Activity Recording Event Completeness** — event fields equal call arguments
    - **Validates: Requirements 1.7**
  - [ ] 3.5 Add `revokeActivityApproval` tests — admin succeeds, non-admin reverts, `isRevoked` set, event emitted
    - _Requirements: 1.6, 1.7_
  - [ ]* 3.6 Write property test for DEFAULT_ADMIN_ROLE Revocation Control (Property 2)
    - **Property 2: DEFAULT_ADMIN_ROLE Revocation Control** — non-admin reverts on `revokeActivityApproval`
    - **Validates: Requirements 1.6**
  - [ ]* 3.7 Write property test for Activity Revocation Event Completeness (Property 4)
    - **Property 4: Activity Revocation Event Completeness** — `isRevoked = true` and event emitted
    - **Validates: Requirements 1.7**
  - [ ] 3.8 Add category reward amount tests — `categoryRewardBps` returns correct basis points for all 6 categories
    - _Requirements: 1.7, 2.1_
  - [ ] 3.9 Add edge case tests — zero-address submitter, empty reason string, re-recording same activityId
    - _Requirements: 1.4, 1.6_

- [ ] 4. Checkpoint — smart contract
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Backend — Prisma schema and database setup
  - Verify `backend/prisma/schema.prisma` has `users`, `activities`, and `verifications` tables with all required fields including `walletAddress`, `onChainActivityId`, `transactionHash`, `blockNumber`, `chainId`, `confirmedAt`, `blockchainError`, and enum types (`Role`, `ActivityStatus`, `BlockchainStatus`, `VerificationDecision`)
  - Create unique indexes on `users.email`, `users.walletAddress`, `activities.onChainActivityId`, `activities.transactionHash`
  - _Requirements: 3.1, 4.1, 5.5_

- [ ] 6. Backend — environment config and core infrastructure
  - [ ] 6.1 Create/update `backend/src/config/env.ts` to validate and export all required env vars: `DATABASE_URL`, `JWT_SECRET`, `SEPOLIA_RPC_URL`, `BACKEND_SIGNER_PRIVATE_KEY`, `CONTRACT_ADDRESS`, `CHAIN_ID`
    - _Requirements: 2.4, 3.1_
  - [ ] 6.2 Create `backend/src/services/evidenceHasher.ts` with four exported functions: `hashActivityId`, `hashEvidenceBytes`, `hashCategory`, `extractRawEvidenceBytes`
    - `extractRawEvidenceBytes` handles base64 data URI, raw base64 string, HTTP/HTTPS URL fetch; throws on `file://` or `content://` or empty buffer
    - _Requirements: 4.2, 4.3, 4.4_
  - [ ] 6.3 Create `backend/src/services/blockchain.service.ts` as a singleton using `ethers.Wallet` + `JsonRpcProvider`
    - Implement `recordApprovedActivity` (waits for 1 confirmation, returns `BlockchainResult`) and `checkSignerStatus`
    - _Requirements: 5.3, 5.5, 6.5_

- [ ] 7. Backend — authentication controller and routes
  - [ ] 7.1 Implement register endpoint: validate body with Zod, bcrypt hash password, create user, return JWT
    - Return 409 `EMAIL_ALREADY_EXISTS` on duplicate; enforce `status = PENDING` on submission
    - _Requirements: 3.1, 3.2_
  - [ ] 7.2 Implement login endpoint: validate credentials, compare bcrypt hash, return JWT with `{ id, email, name, role }`
    - Return 401 `INVALID_CREDENTIALS` on mismatch
    - _Requirements: 3.3, 3.4_
  - [ ] 7.3 Implement `GET /api/auth/me` returning authenticated user profile
    - _Requirements: 3.6_
  - [ ] 7.4 Implement wallet challenge/verify/disconnect endpoints (SIWE-style)
    - `POST /api/auth/wallet/challenge`: generate 32-byte nonce, 10-minute expiry, return challenge message
    - `POST /api/auth/wallet/verify`: recover signer via `ethers.verifyMessage`, assert match, store wallet address, invalidate nonce
    - `POST /api/auth/wallet/disconnect`: clear `walletAddress` from user record
    - Return 401 `SIGNATURE_INVALID` / 409 `WALLET_ALREADY_LINKED` as appropriate
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_
  - [ ] 7.5 Wire auth routes in `backend/src/routes/auth.routes.ts` and mount on `app` in `backend/src/index.ts`
    - _Requirements: 3.1–3.6, 7.1–7.6_

- [ ] 8. Backend — activity controller and routes
  - [ ] 8.1 Implement `POST /api/activities`: validate body, extract evidence bytes via `extractRawEvidenceBytes`, compute all three hashes, persist with `status=PENDING` and `blockchainStatus=NOT_SUBMITTED`
    - Return 400 `INVALID_EVIDENCE` on empty buffer or local path
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [ ]* 8.2 Write property test for Activity Initial State Invariant (Property 7)
    - **Property 7: Activity Initial State Invariant** — status always PENDING, blockchainStatus always NOT_SUBMITTED regardless of request body values
    - **Validates: Requirements 4.1, 4.5**
  - [ ]* 8.3 Write property test for Evidence Hash Determinism (Property 8)
    - **Property 8: Evidence Hash Determinism** — keccak256(Buffer.from(base64, 'base64')) is deterministic
    - **Validates: Requirements 4.2**
  - [ ]* 8.4 Write property test for Category Hash Idempotence (Property 9)
    - **Property 9: Category Hash Idempotence** — normalization is idempotent
    - **Validates: Requirements 4.4**
  - [ ] 8.5 Implement `GET /api/activities` with optional `status`, `category`, `limit` filters, ordered by `createdAt` descending
    - _Requirements: 4.6_
  - [ ]* 8.6 Write property test for Activity List Sort Order Invariant (Property 10)
    - **Property 10: Activity List Sort Order Invariant** — results always descending by createdAt
    - **Validates: Requirements 4.6**
  - [ ] 8.7 Wire activity routes in `backend/src/routes/activity.routes.ts`
    - _Requirements: 4.1–4.6_

- [ ] 9. Backend — verification controller and routes
  - [ ] 9.1 Implement `POST /api/verification/activities/:id/approve`: conflict-of-interest check, atomic Prisma `$transaction` (set APPROVED + create verification record + set blockchainStatus PENDING), async blockchain call, store confirmation or failure
    - Return 403 `CANNOT_VERIFY_OWN_ACTIVITY` on conflict; preserve APPROVED status even on blockchain failure
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [ ]* 9.2 Write property test for Conflict-of-Interest Rejection (Property 11)
    - **Property 11: Conflict-of-Interest Rejection** — submitter cannot approve/reject their own activity
    - **Validates: Requirements 5.2**
  - [ ]* 9.3 Write property test for Two-Phase Audit Isolation (Property 12)
    - **Property 12: Two-Phase Audit Isolation** — blockchain failure does not roll back DB approval
    - **Validates: Requirements 5.4**
  - [ ] 9.4 Implement `POST /api/verification/activities/:id/reject`: validate remarks ≥ 5 chars, set REJECTED, create verification record
    - Return 400 `REMARKS_REQUIRED` on short remarks
    - _Requirements: 5.6, 5.7_
  - [ ] 9.5 Implement `POST /api/verification/activities/:id/retry-blockchain`: return existing confirmation if already CONFIRMED, else re-attempt anchoring
    - _Requirements: 5.8_
  - [ ]* 9.6 Write property test for Blockchain Confirmation Idempotence (Property 13)
    - **Property 13: Blockchain Confirmation Idempotence** — retry on CONFIRMED returns existing data, no new transaction
    - **Validates: Requirements 5.8**
  - [ ] 9.7 Implement `GET /api/verification/stats` returning pending, approved, rejected counts
    - _Requirements: 11.4_
  - [ ] 9.8 Wire verification routes in `backend/src/routes/verification.routes.ts` with `requireRole('VERIFIER', 'ADMIN')` middleware
    - _Requirements: 5.1–5.8_

- [ ] 10. Backend — admin controller and routes
  - [ ] 10.1 Implement `PATCH /api/admin/users/:id/role`: update role in PostgreSQL; guard against demoting sole admin with 400 `CANNOT_DEMOTE_SOLE_ADMIN`
    - _Requirements: 6.1, 6.2_
  - [ ] 10.2 Implement `POST /api/admin/activities/:id/revoke-approval`: validate reason ≥ 5 chars, set REJECTED, create verification audit record, preserve all original submission fields
    - Return 400 `REASON_REQUIRED` on short reason
    - _Requirements: 6.3, 6.4_
  - [ ]* 10.3 Write property test for Admin Revocation Data Preservation Invariant (Property 14)
    - **Property 14: Admin Revocation Data Preservation Invariant** — original submission fields unchanged after revocation
    - **Validates: Requirements 6.3**
  - [ ] 10.4 Implement `GET /api/admin/blockchain/audit`: call `blockchainService.checkSignerStatus`, include per-status activity counts
    - _Requirements: 6.5_
  - [ ]* 10.5 Write property test for Blockchain Audit Endpoint Completeness (Property 15)
    - **Property 15: Blockchain Audit Endpoint Completeness** — all six required fields present and non-null
    - **Validates: Requirements 6.5**
  - [ ] 10.6 Implement `GET /api/admin/verifiers` returning per-verifier total, approved, and rejected counts
    - _Requirements: 6.6_
  - [ ] 10.7 Wire admin routes in `backend/src/routes/admin.routes.ts` with `requireRole('ADMIN')` middleware
    - _Requirements: 6.1–6.6_

- [ ] 11. Backend — auth/RBAC middleware and error handler
  - Implement `requireAuth` in `backend/src/middleware/auth.ts`: validate JWT, inject `req.user`, return 401 on missing/invalid/expired token
  - Implement `requireRole` factory returning middleware that returns 403 on role mismatch
  - Update `backend/src/middleware/errorHandler.ts` to map Zod errors, Prisma unique-constraint errors, and JWT errors to the standard `{ success: false, error: { code, message } }` format
  - _Requirements: 3.5, 5.1, 6.1_

- [ ] 12. Backend — seed script
  - Update `backend/prisma/seed.ts` to create three demo users (Alex Rivers/USER, Green Registry Auditor/VERIFIER, Registry Administrator/ADMIN) with known passwords and at least 16 pre-seeded eco-activities across categories and statuses
  - _Requirements: 13.1, 13.4_

- [ ] 13. Backend — Jest integration test suite (18 tests)
  - [ ] 13.1 Write auth tests: register success, duplicate email → 409, login success, bad password → 401, JWT validation, `/me` endpoint
    - _Requirements: 3.1–3.6, 14.2_
  - [ ]* 13.2 Write property test for JWT Authentication Round Trip (Property 5)
    - **Property 5: JWT Authentication Round Trip** — decoded JWT payload matches registration data
    - **Validates: Requirements 3.1, 3.3**
  - [ ]* 13.3 Write property test for JWT Validity Enforcement (Property 6)
    - **Property 6: JWT Validity Enforcement** — expired/tampered JWT → 401
    - **Validates: Requirements 3.5**
  - [ ] 13.4 Write RBAC role-boundary tests: USER blocked from VERIFIER endpoint, VERIFIER blocked from ADMIN endpoint, conflict-of-interest rejection
    - _Requirements: 14.4_
  - [ ] 13.5 Write blockchain service behavior tests: CONFIRMED retry returns existing record (idempotency), FAILED activity preserves APPROVED status
    - _Requirements: 5.4, 5.8, 14.2_
  - [ ] 13.6 Write wallet challenge tests: nonce generation, signature recovery, replay prevention, disconnect
    - _Requirements: 7.1–7.6, 14.2_
  - [ ]* 13.7 Write property test for Wallet Challenge Nonce Single-Use (Property 16)
    - **Property 16: Wallet Challenge Nonce Single-Use** — consumed nonce cannot be reused
    - **Validates: Requirements 7.3, 7.4**
  - [ ]* 13.8 Write property test for Wallet Signature Recovery Correctness (Property 17)
    - **Property 17: Wallet Signature Recovery Correctness** — ethers.verifyMessage recovers correct address
    - **Validates: Requirements 7.2**
  - [ ]* 13.9 Write property test for Wallet Disconnect Clears Address (Property 18)
    - **Property 18: Wallet Disconnect Clears Address** — walletAddress is null after disconnect
    - **Validates: Requirements 7.6**

- [ ] 14. Checkpoint — backend complete
  - Ensure all 18 backend tests pass and `npx tsc --noEmit` in `backend/` reports zero errors, ask the user if questions arise.

- [ ] 15. Frontend — design tokens and shared constants
  - Create/update `constants/colors.ts` with `lightTheme` and `darkTheme` using the design token values (eco green `#10B981`, surfaces, status colors)
  - Create `constants/typography.ts` and `constants/spacing.ts` with consistent scale values
  - Create `constants/categories.ts` mapping each category string to icon name and CO₂ label
  - _Requirements: 8.6_

- [ ] 16. Frontend — context providers and custom hooks
  - [ ] 16.1 Create `hooks/useTheme.ts` with `toggleTheme` persisting preference in `AsyncStorage`
    - _Requirements: 8.3_
  - [ ] 16.2 Create `hooks/useActivities.ts` returning activities list, loading/error states, `backendConnected`, `activeApiUrl`, `refreshActivities`
    - Resolve API base URL from `EXPO_PUBLIC_API_URL`, falling back to LAN IP
    - _Requirements: 8.7, 9.1_
  - [ ] 16.3 Create `hooks/useWallet.ts` with `WalletStatus` state machine, `connectWallet`, `disconnectWallet`, `switchNetworkToSepolia`; implement the full MetaMask deep-link → SIWE challenge → verify flow
    - _Requirements: 12.1, 12.2, 12.3, 12.4_
  - [ ] 16.4 Create `hooks/useResponsive.ts` returning `moderateScale`, `screenWidth`, `screenHeight`
    - _Requirements: 8.4_
  - [ ] 16.5 Create `app/_layout.tsx` root layout mounting `ThemeProvider` and `AuthProvider`; create `AuthContext` with register/login/logout and JWT storage in `AsyncStorage`
    - _Requirements: 8.1, 8.2_

- [ ] 17. Frontend — login, register, and submit-activity screens
  - [ ] 17.1 Implement `app/login.tsx` with email/password form, inline validation, three one-click demo login buttons that pre-fill and submit credentials
    - _Requirements: 8.5, 13.2_
  - [ ] 17.2 Implement `app/register.tsx` with name/email/password form and inline validation
    - _Requirements: 8.5, 9.5_
  - [ ] 17.3 Implement `app/submit-activity.tsx` with all required fields (title, description, category picker, location, activityDate), camera/gallery evidence picker, inline validation, POST to `/api/activities`, success confirmation and navigation back
    - _Requirements: 9.3, 9.4, 9.5, 9.6_

- [ ] 18. Frontend — Home and Impact tab screens
  - [ ] 18.1 Implement `app/(tabs)/index.tsx` (Home): pull-to-refresh stats (total, verified, pending), recent activity feed ordered by date, each card showing title, category icon, status badge, date; FAB navigates to submit-activity
    - _Requirements: 9.1, 9.2, 9.3_
  - [ ] 18.2 Implement `app/(tabs)/impact.tsx` (Impact): filter tabs (ALL / VERIFIED / PENDING / REJECTED / ON_CHAIN), activity detail modal with all fields plus blockchain status, Etherscan deep-link on CONFIRMED, aggregate impact metrics
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

- [ ] 19. Frontend — Wallet tab screen
  - Implement `app/(tabs)/wallet.tsx`: "Connect MetaMask" button triggering `useWallet.connectWallet`, network warning if not Sepolia, display checksummed address / network name / ETH balance when connected, "Disconnect Wallet" button calling disconnect, show contract info panel
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [ ] 20. Frontend — Profile tab, verifier portal, and admin portal screens
  - [ ] 20.1 Implement `app/(tabs)/profile.tsx`: user info, theme toggle, role-switching shortcut buttons for three demo accounts, conditional "Open Verifier Portal" (VERIFIER/ADMIN) and "Open Admin Console" (ADMIN) buttons
    - _Requirements: 8.3, 11.1, 11.2, 13.3_
  - [ ] 20.2 Implement `app/verifier-portal.tsx`: guard redirect for USER role, pending/approved/rejected queue stats from `/api/verification/stats`, activity review list with conflict-of-interest badge and disabled controls for own submissions, approve/reject controls
    - _Requirements: 11.3, 11.4, 11.5_
  - [ ] 20.3 Implement `app/admin-portal.tsx`: guard redirect for non-ADMIN, role management panel (PATCH role), "Revoke Approval" action with mandatory reason modal (≥ 5 chars), blockchain audit panel from `/api/admin/blockchain/audit`, verifier performance table
    - _Requirements: 11.3, 11.6, 6.1–6.6_

- [ ] 21. Frontend — bottom tab navigation
  - Update `app/(tabs)/_layout.tsx` with four tabs (Home, Impact, Wallet, Profile), icons, and safe-area insets; wire all screens into navigation tree
  - _Requirements: 8.2, 8.4_

- [ ] 22. Checkpoint — frontend complete
  - Ensure the app starts without errors via Expo (`npx expo start`), `npx tsc --noEmit` in project root reports zero TypeScript errors, ask the user if questions arise.

- [ ] 23. Documentation — technical files
  - [ ] 23.1 Update `README.md` with project summary, tech stack, contract address, demo credentials, quick-start instructions, test commands, screen descriptions, and repository structure
    - _Requirements: 15.1_
  - [ ] 23.2 Update `API_DOCUMENTATION.md` covering every endpoint: HTTP method, path, auth requirement, request body schema, success response, and error response
    - _Requirements: 15.2_
  - [ ] 23.3 Update `ARCHITECTURE.md` covering multi-tier architecture, two-phase audit workflow, evidence hashing model, RBAC design, and MetaMask wallet integration flow
    - _Requirements: 15.3_
  - [ ] 23.4 Update `BLOCKCHAIN_STATUS.md` with deployed contract address, network, deployer, BackendSigner, balance, and remaining authorization steps
    - _Requirements: 15.4_
  - [ ] 23.5 Update `DEMO_GUIDE.md` with step-by-step examiner walkthrough covering all seven evaluation scenarios
    - _Requirements: 15.5_

- [ ] 24. Academic deliverables — presentation and report
  - [ ] 24.1 Create `PRESENTATION_CONTENT.md` with exactly 6 slides: Title/Cover, Problem Statement, Solution—CarbonQuest, Technology Stack (includes contract address `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`, Etherscan URL, BackendSigner), System Working, Conclusion & Future Scope; include evaluation-criterion-aligned talking points for all 6 mark bands
    - _Requirements: 16.1, 16.2, 16.3, 16.4_
  - [ ] 24.2 Create `PROJECT_REPORT.md` with 15–20 pages covering Abstract, Introduction, Literature Review, System Architecture, Smart Contract Design, Backend Implementation, Frontend Design, Blockchain Integration, Testing & Results, Conclusion, Future Scope, References; include formatting preamble (Times New Roman 12pt, 16pt Bold headings, 1.5 line spacing, justified, page numbers); reference Prisma schema tables and two-phase audit workflow
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_

- [ ] 25. Final checkpoint — full system
  - Ensure all 33 contract tests pass, all 18 backend tests pass, TypeScript reports zero errors in both root and backend, documentation files exist and are complete, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at smart contract, backend, frontend, and full-system milestones
- Property tests validate universal correctness properties from the design document
- The frontend uses TypeScript/React Native/Expo — the language is TypeScript throughout
- Backend private key and RPC URL must be set in `backend/.env` before blockchain tasks can run end-to-end

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1", "3.3", "3.5", "3.8", "3.9"] },
    { "id": 3, "tasks": ["3.2", "3.4", "3.6", "3.7"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5"] },
    { "id": 6, "tasks": ["6.1", "6.2", "6.3"] },
    { "id": 7, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 8, "tasks": ["7.4"] },
    { "id": 9, "tasks": ["7.5", "8.1", "8.5"] },
    { "id": 10, "tasks": ["8.2", "8.3", "8.4", "8.6"] },
    { "id": 11, "tasks": ["8.7", "9.1", "9.4", "9.5"] },
    { "id": 12, "tasks": ["9.2", "9.3", "9.6"] },
    { "id": 13, "tasks": ["9.7", "9.8", "10.1", "10.2", "10.4", "10.6"] },
    { "id": 14, "tasks": ["10.3", "10.5"] },
    { "id": 15, "tasks": ["10.7", "11"] },
    { "id": 16, "tasks": ["12"] },
    { "id": 17, "tasks": ["13.1", "13.4", "13.5", "13.6"] },
    { "id": 18, "tasks": ["13.2", "13.3", "13.7", "13.8", "13.9"] },
    { "id": 19, "tasks": ["14"] },
    { "id": 20, "tasks": ["15"] },
    { "id": 21, "tasks": ["16.1", "16.2", "16.3", "16.4"] },
    { "id": 22, "tasks": ["16.5"] },
    { "id": 23, "tasks": ["17.1", "17.2", "17.3"] },
    { "id": 24, "tasks": ["18.1", "18.2"] },
    { "id": 25, "tasks": ["19"] },
    { "id": 26, "tasks": ["20.1", "20.2", "20.3"] },
    { "id": 27, "tasks": ["21"] },
    { "id": 28, "tasks": ["22"] },
    { "id": 29, "tasks": ["23.1", "23.2", "23.3", "23.4", "23.5"] },
    { "id": 30, "tasks": ["24.1", "24.2"] },
    { "id": 31, "tasks": ["25"] }
  ]
}
```
