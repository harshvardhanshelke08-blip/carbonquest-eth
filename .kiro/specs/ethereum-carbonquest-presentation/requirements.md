# Requirements Document

## Introduction

CarbonQuest is a decentralized eco-activity rewards platform built on Ethereum (Sepolia testnet, mainnet-ready). It enables users to submit environmental activities with photo evidence, have verifiers audit and approve those submissions via a two-phase workflow, and have approved activities cryptographically anchored to the `CarbonQuestRegistry` smart contract — minting on-chain proof without exposing PII. The platform targets a college final-year presentation and must score maximum marks across innovation, smart contract quality, UI/UX integration, functionality and testing, documentation, and live demo. The deliverables include a fully functional end-to-end system, a 6-slide PPT content file, and a formatted 15–20 page project report.

The end-to-end user flow is: register → submit eco-activity with photo evidence → verifier approves → backend signer anchors activity hash on-chain → user wallet shows verified on-chain status. The system runs on Android and iOS via React Native / Expo, with a Node.js / Express backend backed by PostgreSQL (Prisma), and a Solidity smart contract deployed at `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18` on Ethereum Sepolia.

---

## Glossary

- **CarbonQuest**: The name of the eco-activity rewards platform.
- **CarbonQuestRegistry**: The Solidity smart contract deployed on Ethereum Sepolia (Chain ID: 11155111) at address `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`.
- **Registry**: Shorthand for the CarbonQuestRegistry smart contract.
- **Backend**: The Node.js / Express REST API running on port 5001.
- **App**: The React Native / Expo cross-platform mobile application.
- **User**: A registered platform participant with role `USER`.
- **Verifier**: A platform participant with role `VERIFIER` who audits eco-activity submissions.
- **Admin**: A platform participant with role `ADMIN` who manages users, roles, and system governance.
- **Activity**: An environmental action (e.g., tree plantation, solar installation) submitted by a User.
- **EvidenceHash**: A Keccak-256 hash of the raw binary bytes of the submitted photo evidence.
- **ActivityId**: A Keccak-256 hash of the activity UUID used as the on-chain identifier (`bytes32`).
- **CategoryHash**: A Keccak-256 hash of the lowercase-trimmed category string.
- **BackendSigner**: A dedicated server-side Ethereum wallet (`0xa32322597d3c2799df48c194077aC1C393323Dfc`) holding `VERIFIER_ROLE` on the Registry contract.
- **Deployer**: The admin wallet (`0x21645a744D4cdacE2946B6047c2Acf2bd216313b`) holding `DEFAULT_ADMIN_ROLE`.
- **JWT**: A signed JSON Web Token used for session authentication.
- **RBAC**: Role-Based Access Control with three tiers: USER, VERIFIER, ADMIN.
- **Two-Phase Audit**: The workflow where Phase 1 persists approval in PostgreSQL and Phase 2 anchors to the blockchain asynchronously.
- **BlockchainStatus**: The on-chain lifecycle state of an Activity: `NOT_SUBMITTED`, `PENDING`, `CONFIRMED`, or `FAILED`.
- **PPT**: The 6-slide PowerPoint presentation content file required for college evaluation.
- **ProjectReport**: The 15–20 page formatted academic report required for college evaluation.
- **Sepolia**: Ethereum Sepolia testnet (Chain ID: 11155111).
- **MetaMask**: The non-custodial browser/mobile wallet used for user wallet connection.
- **SIWE**: Sign-In With Ethereum — EIP-4361 nonce challenge-response protocol used for wallet authentication.
- **EAS**: Expo Application Services used for building production APKs.
- **Hardhat**: Solidity development and testing framework used for the smart contract.

---

## Requirements

### Requirement 1: Smart Contract — Deployed and Verifier-Authorized on Sepolia

**User Story:** As an evaluator, I want the CarbonQuestRegistry smart contract to be live, source-verified, and fully authorized on Ethereum Sepolia so that I can confirm blockchain integration is real and not simulated.

#### Acceptance Criteria

1. THE Registry SHALL be deployed at address `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18` on Sepolia (Chain ID: 11155111) with source code verified on Etherscan.
2. THE Registry SHALL grant `VERIFIER_ROLE` to the BackendSigner address `0xa32322597d3c2799df48c194077aC1C393323Dfc` via the `grantRole` function called by the Deployer.
3. WHEN the authorization script `contracts/scripts/authorize-backend-signer.ts` is executed with `--network sepolia`, THE Registry SHALL return `true` from `isVerifier(BackendSigner)` after one block confirmation.
4. THE Registry SHALL expose a `recordApprovedActivity(bytes32 activityId, bytes32 evidenceHash, bytes32 categoryHash, address submitter)` function callable only by addresses holding `VERIFIER_ROLE`.
5. IF a caller without `VERIFIER_ROLE` invokes `recordApprovedActivity`, THEN THE Registry SHALL revert the transaction with an `AccessControl` error.
6. THE Registry SHALL expose a `revokeActivityApproval(bytes32 activityId, string reason)` function callable only by addresses holding `DEFAULT_ADMIN_ROLE`.
7. THE Registry SHALL emit an event for every successfully recorded activity and every revocation so that off-chain indexers can track on-chain state.
8. WHEN the Hardhat test suite in `contracts/test/` is executed, THE Registry SHALL pass all 33 test cases with zero failures.

---

### Requirement 2: Smart Contract — Mainnet-Ready Configuration

**User Story:** As an evaluator assessing production readiness, I want the codebase to support Ethereum mainnet deployment without code changes so that the project demonstrates real-world viability.

#### Acceptance Criteria

1. THE Registry SHALL compile with Solidity 0.8.24 without errors or warnings under both `sepolia` and `mainnet` Hardhat network configurations.
2. WHERE the `mainnet` network is configured in `hardhat.config.ts`, THE Registry SHALL deploy using the same bytecode and ABI as the Sepolia deployment.
3. THE Registry SHALL use OpenZeppelin `AccessControl` version 5.x so that the RBAC model is auditable and standard-compliant for mainnet.
4. THE Backend SHALL read the target `CHAIN_ID` from an environment variable so that switching from Sepolia (11155111) to mainnet (1) requires only a `.env` change.

---

### Requirement 3: Backend API — Authentication and Session Management

**User Story:** As a user, I want to register and log in securely so that my activities are associated with my identity and my session is protected.

#### Acceptance Criteria

1. WHEN a registration request is received with a valid name, email, and password (minimum 6 characters), THE Backend SHALL create a new User record in PostgreSQL with a bcrypt-hashed password and return a signed JWT.
2. IF a registration request is received with an email that already exists in PostgreSQL, THEN THE Backend SHALL return HTTP 409 with error code `EMAIL_ALREADY_EXISTS`.
3. WHEN a login request is received with a valid email and matching password, THE Backend SHALL return a signed JWT containing user ID, email, and role.
4. IF a login request is received with an incorrect password or unknown email, THEN THE Backend SHALL return HTTP 401 with error code `INVALID_CREDENTIALS`.
5. WHEN a request is received with an `Authorization: Bearer <token>` header, THE Backend SHALL validate the JWT signature and reject expired tokens with HTTP 401.
6. THE Backend SHALL expose `GET /api/auth/me` returning the authenticated user's profile when a valid JWT is supplied.

---

### Requirement 4: Backend API — Eco-Activity Submission

**User Story:** As a user, I want to submit an eco-activity with photo evidence so that my environmental actions are recorded and queued for verification.

#### Acceptance Criteria

1. WHEN an authenticated request is received at `POST /api/activities` with a valid title, description, category, location, activity date, and evidence (image URL or base64), THE Backend SHALL persist the Activity with status `PENDING` and `blockchainStatus` `NOT_SUBMITTED`.
2. WHEN `evidenceBase64` is provided in the request body, THE Backend SHALL decode the raw binary bytes and compute the EvidenceHash via `keccak256(buffer)` before storing it.
3. IF `evidenceBase64` decodes to an empty buffer or is a local device path (`file://` or `content://`), THEN THE Backend SHALL return HTTP 400 with error code `INVALID_EVIDENCE`.
4. THE Backend SHALL compute the CategoryHash as `keccak256(toUtf8Bytes(category.trim().toLowerCase()))` and store it alongside the ActivityId hash.
5. THE Backend SHALL enforce activity status as `PENDING` on submission regardless of any status value sent in the request body.
6. WHEN `GET /api/activities` is called, THE Backend SHALL return activities with optional filtering by `status`, `category`, and `limit`, ordered by `createdAt` descending.

---

### Requirement 5: Backend API — Two-Phase Verifier Audit Workflow

**User Story:** As a verifier, I want to approve or reject eco-activities so that legitimate submissions are anchored on-chain and fraudulent ones are rejected with an audit trail.

#### Acceptance Criteria

1. WHEN an authenticated VERIFIER calls `POST /api/verification/activities/:id/approve` with optional remarks, THE Backend SHALL atomically set the Activity status to `APPROVED` in PostgreSQL and create a Verification audit record before attempting blockchain anchoring.
2. IF the Activity's `userId` matches the VERIFIER's user ID, THEN THE Backend SHALL return HTTP 403 with error code `CANNOT_VERIFY_OWN_ACTIVITY` without modifying the Activity.
3. WHEN Phase 1 approval persists successfully, THE Backend SHALL asynchronously attempt on-chain anchoring by calling `recordApprovedActivity` on the Registry via the BackendSigner.
4. IF the BackendSigner is not authorized on the Registry, THEN THE Backend SHALL set `blockchainStatus` to `FAILED` with a descriptive error message, while preserving the `APPROVED` status in PostgreSQL.
5. WHEN blockchain anchoring succeeds and receives one block confirmation, THE Backend SHALL set `blockchainStatus` to `CONFIRMED` and store the transaction hash, block number, contract address, chain ID, and confirmation timestamp.
6. WHEN an authenticated VERIFIER calls `POST /api/verification/activities/:id/reject` with a remarks string of at least 5 characters, THE Backend SHALL set the Activity status to `REJECTED` and create a Verification audit record.
7. IF the rejection request omits remarks or provides fewer than 5 characters, THEN THE Backend SHALL return HTTP 400 with error code `REMARKS_REQUIRED`.
8. WHEN an authenticated VERIFIER calls `POST /api/verification/activities/:id/retry-blockchain` on a `CONFIRMED` Activity, THE Backend SHALL return the existing confirmation without submitting a new transaction.

---

### Requirement 6: Backend API — Admin Governance Operations

**User Story:** As an admin, I want to manage user roles, monitor verifier performance, and revoke fraudulent approvals so that the platform maintains integrity.

#### Acceptance Criteria

1. WHEN an authenticated ADMIN calls `PATCH /api/admin/users/:id/role` with a valid role value (`USER`, `VERIFIER`, or `ADMIN`), THE Backend SHALL update the user's role in PostgreSQL and return the updated user record.
2. IF an ADMIN attempts to demote the only remaining ADMIN account, THEN THE Backend SHALL return HTTP 400 with error code `CANNOT_DEMOTE_SOLE_ADMIN`.
3. WHEN an authenticated ADMIN calls `POST /api/admin/activities/:id/revoke-approval` with a reason of at least 5 characters, THE Backend SHALL set Activity status to `REJECTED`, create a Verification audit record with decision `REJECTED` and the supplied reason, and preserve all original submission data.
4. IF the revocation reason is fewer than 5 characters or empty, THEN THE Backend SHALL return HTTP 400 with error code `REASON_REQUIRED`.
5. THE Backend SHALL expose `GET /api/admin/blockchain/audit` returning the contract address, chain ID, BackendSigner address, ETH balance, `isAuthorized` boolean, and per-status activity counts.
6. THE Backend SHALL expose `GET /api/admin/verifiers` returning each verifier's total verifications, approved count, and rejected count.

---

### Requirement 7: Backend API — MetaMask Wallet Challenge Authentication

**User Story:** As a user, I want to link my MetaMask wallet to my account via cryptographic challenge signing so that my on-chain identity is securely associated with my platform profile.

#### Acceptance Criteria

1. WHEN an authenticated user calls `POST /api/auth/wallet/challenge` with a valid Ethereum wallet address, THE Backend SHALL generate a 32-byte single-use random nonce, store it with an expiry of 10 minutes, and return a human-readable SIWE-style challenge message.
2. WHEN an authenticated user calls `POST /api/auth/wallet/verify` with the wallet address, signature, and nonce, THE Backend SHALL recover the signer address via `ethers.verifyMessage` and assert it matches the submitted address.
3. IF signature verification succeeds and the nonce has not expired, THE Backend SHALL associate the wallet address with the user record in PostgreSQL and immediately invalidate the nonce to prevent replay.
4. IF the recovered address does not match, the nonce has expired, or the nonce has already been consumed, THEN THE Backend SHALL return HTTP 401 with error code `SIGNATURE_INVALID`.
5. IF the wallet address is already linked to a different user account, THEN THE Backend SHALL return HTTP 409 with error code `WALLET_ALREADY_LINKED`.
6. WHEN an authenticated user calls `POST /api/auth/wallet/disconnect`, THE Backend SHALL remove the wallet address from the user's PostgreSQL record.

---

### Requirement 8: Frontend — Cross-Platform App with Clean UI

**User Story:** As a user on Android or iOS, I want a polished, responsive mobile interface so that I can navigate all features intuitively during the demo.

#### Acceptance Criteria

1. THE App SHALL run on Android (API level 29+) and iOS (iOS 15+) without native build errors when started via Expo.
2. THE App SHALL implement bottom tab navigation with four tabs: Home (dashboard), Impact (activity history), Wallet (Web3), and Profile (settings).
3. THE App SHALL support light and dark theme toggling, persisting the user's preference in AsyncStorage.
4. WHEN the device is in portrait orientation, THE App SHALL render all screens within safe area bounds with no content clipped by notches or navigation bars.
5. THE App SHALL display loading states (spinner or skeleton) during all API fetch operations and error states with user-readable messages when requests fail.
6. THE App SHALL apply consistent design tokens (colors, typography, spacing) defined in `constants/` across all screens.
7. THE App SHALL dynamically resolve the backend API base URL from `EXPO_PUBLIC_API_URL`, falling back to the LAN IP (`http://192.168.0.105:5001/api`) so that physical Android and iOS devices can reach the backend.

---

### Requirement 9: Frontend — User Dashboard and Activity Submission

**User Story:** As a user, I want to see live stats and submit eco-activities from the Home tab so that I can track my environmental impact in real time.

#### Acceptance Criteria

1. WHEN the Home screen loads, THE App SHALL fetch and display the total activity count, verified count, and pending count from the Backend, refreshing these stats when the user pulls-to-refresh.
2. THE App SHALL display a feed of recent activities on the Home screen ordered by submission date descending, each card showing title, category icon, status badge, and submission date.
3. WHEN a user taps a floating action button or "Submit Activity" shortcut, THE App SHALL navigate to the submit-activity screen.
4. WHEN the submit-activity form is submitted with all required fields and evidence, THE App SHALL call `POST /api/activities`, display a success confirmation, and navigate back to the Home tab.
5. IF any required field is missing on the submit-activity form, THE App SHALL display an inline validation error on the offending field without submitting the request.
6. THE App SHALL allow photo evidence to be captured via the device camera or selected from the device gallery.

---

### Requirement 10: Frontend — Impact History and On-Chain Proof

**User Story:** As a user, I want to view my full activity history with on-chain proof details so that I can present verifiable evidence of my eco-actions.

#### Acceptance Criteria

1. THE App SHALL display the Impact screen with filter tabs: ALL, VERIFIED, PENDING, REJECTED, and ON_CHAIN.
2. WHEN a user taps an activity card on the Impact screen, THE App SHALL open a detail modal showing title, category, description, location, activity date, evidence photo preview, verification decision, auditor remarks, and Ethereum Sepolia blockchain status.
3. WHEN `blockchainStatus` is `CONFIRMED`, THE App SHALL display the transaction hash, block number, and a tappable link that opens Sepolia Etherscan.
4. WHEN `blockchainStatus` is `FAILED` or `PENDING`, THE App SHALL display a descriptive status message explaining why on-chain anchoring has not yet completed.
5. THE App SHALL show aggregate impact metrics on the Impact screen: total CO₂ equivalent (derived from category and count), number of on-chain verified activities, and total activities submitted.

---

### Requirement 11: Frontend — Verifier and Admin Portals

**User Story:** As a verifier or admin, I want dedicated portal screens so that I can conduct audits and manage the platform during the demo.

#### Acceptance Criteria

1. WHILE the authenticated user holds role `VERIFIER` or `ADMIN`, THE App SHALL display the "Open Verifier Portal" button on the Profile tab.
2. WHILE the authenticated user holds role `ADMIN`, THE App SHALL display the "Open Admin Console" button on the Profile tab.
3. THE App SHALL prevent users with role `USER` from navigating to the verifier-portal or admin-portal routes by redirecting them to the Home tab.
4. WHEN the Verifier Portal loads, THE App SHALL display the pending queue count, approved count, and rejected count fetched from `GET /api/verification/stats`.
5. THE App SHALL display a conflict-of-interest badge on activity cards where the submitter ID matches the authenticated verifier's ID, and disable the approve/reject controls for those activities.
6. WHEN an admin taps "Revoke Approval" on an activity, THE App SHALL display a modal requiring a mandatory reason (minimum 5 characters) before submitting the revocation request.

---

### Requirement 12: Frontend — MetaMask Wallet Integration

**User Story:** As a user, I want to connect my MetaMask wallet via deep link so that my on-chain identity is linked to my platform profile and shown in the Wallet tab.

#### Acceptance Criteria

1. WHEN a user taps "Connect MetaMask" in the Wallet tab or Profile screen, THE App SHALL invoke the `@metamask/connect-evm` SDK to initiate a deep-link connection to MetaMask Mobile.
2. WHEN the MetaMask connection returns an account address, THE App SHALL check the active network chain ID and display a warning if it is not Sepolia (11155111).
3. WHEN a valid Sepolia connection is established, THE App SHALL initiate the SIWE nonce challenge flow by calling `POST /api/auth/wallet/challenge` and presenting the message to the user via `personal_sign`.
4. WHEN the signed challenge is returned from MetaMask, THE App SHALL submit it to `POST /api/auth/wallet/verify` and display "Verified & Linked" on success.
5. WHEN the wallet is connected and verified, THE App SHALL display the wallet address (checksummed), network name, and ETH balance in the Wallet tab.
6. WHEN a user taps "Disconnect Wallet", THE App SHALL call `POST /api/auth/wallet/disconnect` and reset the wallet connection state to disconnected.

---

### Requirement 13: Demo Credentials and One-Click Role Switching

**User Story:** As an evaluator, I want pre-seeded demo accounts and one-click login shortcuts so that the end-to-end demo can be performed without manual typing.

#### Acceptance Criteria

1. THE Backend seed script (`backend/prisma/seed.ts`) SHALL create three demo users: Alex Rivers (`USER`), Green Registry Auditor (`VERIFIER`), and Registry Administrator (`ADMIN`) with known passwords.
2. THE App login screen SHALL display one-click login buttons for each of the three demo accounts that pre-fill and submit credentials without manual input.
3. THE App Profile tab SHALL display role-switching shortcut buttons that re-authenticate as any demo account with a single tap.
4. WHEN the seed script is executed via `npx prisma db seed`, THE Backend SHALL create at least 16 pre-seeded eco-activities across multiple categories and statuses, including both APPROVED and PENDING records.

---

### Requirement 14: Testing and Quality Assurance

**User Story:** As an evaluator assessing functionality and testing, I want comprehensive automated test suites so that the system's correctness is demonstrable.

#### Acceptance Criteria

1. WHEN the Hardhat test suite is executed via `npx hardhat test` in the `contracts/` directory, THE Registry SHALL pass all 33 smart contract unit tests covering role access, activity recording, revocation, event emission, and edge cases.
2. WHEN the backend test suite is executed via `npm test` in the `backend/` directory, THE Backend SHALL pass all 18 integration tests covering RBAC enforcement, blockchain service behavior, wallet challenge verification, and API error handling.
3. WHEN TypeScript type-checking is executed via `npx tsc --noEmit` in the project root and in `backend/`, THE App and THE Backend SHALL report zero TypeScript errors.
4. THE Backend test suite SHALL include at least one test per RBAC role boundary (USER blocked from VERIFIER endpoint, VERIFIER blocked from ADMIN endpoint, conflict-of-interest rejection).
5. THE smart contract test suite SHALL include tests for: recording an activity as an authorized verifier, rejecting a call from an unauthorized address, emitting the correct event fields, and revoking an activity as admin.

---

### Requirement 15: GitHub-Ready Codebase and Technical Documentation

**User Story:** As an evaluator assessing documentation, I want a well-organized repository with comprehensive technical documentation so that the project structure and design decisions are clear.

#### Acceptance Criteria

1. THE project root SHALL contain a `README.md` covering project summary, technology stack, smart contract address, demo credentials, quick-start instructions, test commands, screen descriptions, and repository structure.
2. THE project SHALL contain an `API_DOCUMENTATION.md` detailing every endpoint: HTTP method, path, authentication requirement, request body schema, success response, and error response.
3. THE project SHALL contain an `ARCHITECTURE.md` covering the multi-tier architecture, two-phase audit workflow, cryptographic evidence hashing model, RBAC design, and MetaMask wallet integration flow.
4. THE project SHALL contain a `BLOCKCHAIN_STATUS.md` documenting the deployed contract address, network, deployer address, BackendSigner address and balance, and remaining authorization steps.
5. THE project SHALL contain a `DEMO_GUIDE.md` providing a step-by-step examiner walkthrough covering all seven evaluation scenarios.
6. THE `.gitignore` SHALL exclude `node_modules/`, `.env` files, `dist/`, `build/`, and `*.key` files so that no secrets or build artifacts are committed.

---

### Requirement 16: PPT Presentation Content

**User Story:** As a college presenter, I want a 6-slide PowerPoint content file so that I can deliver a structured, evaluation-ready presentation.

#### Acceptance Criteria

1. THE PPT content file SHALL contain exactly 6 slides with the following titles in order: "Title / Cover Slide", "Problem Statement", "Solution — CarbonQuest", "Technology Stack", "System Working", and "Conclusion & Future Scope".
2. THE PPT content file SHALL include the contract address `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`, the Etherscan URL, and the BackendSigner address in the Technology Stack or System Working slide.
3. THE PPT content file SHALL include evaluation-criterion-aligned talking points for Innovation (15 marks), Smart Contract Quality (20 marks), UI/UX Integration (15 marks), Functionality & Testing (15 marks), Documentation (15 marks), and Final Presentation & Demo (20 marks).
4. THE PPT content file SHALL be saved as a Markdown document (`PRESENTATION_CONTENT.md`) in the project root with slide boundaries clearly delimited.

---

### Requirement 17: Project Report

**User Story:** As a college student, I want a complete 15–20 page project report formatted per academic standards so that I can submit it for evaluation.

#### Acceptance Criteria

1. THE ProjectReport SHALL be 15–20 pages long and cover: Abstract, Introduction, Literature Review / Related Work, System Architecture, Smart Contract Design, Backend Implementation, Frontend Design, Blockchain Integration, Testing & Results, Conclusion, Future Scope, and References.
2. THE ProjectReport SHALL be formatted in Times New Roman 12pt body text, 16pt Bold headings, 1.5 line spacing, justified alignment, and include page numbers.
3. THE ProjectReport SHALL reference the deployed contract address, Etherscan link, Sepolia network, Prisma schema tables (User, Activity, Verification), and the two-phase audit workflow.
4. THE ProjectReport SHALL be saved as `PROJECT_REPORT.md` in the project root, with formatting annotations (font, size, spacing) embedded as comments or a preamble note.
5. THE ProjectReport SHALL include a system architecture diagram description and a data-flow description covering the full end-to-end flow from user registration to on-chain confirmation.
