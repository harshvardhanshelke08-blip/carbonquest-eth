# 🎬 CarbonQuest Demonstration & Examiner Evaluation Guide

This guide walks reviewers step-by-step through evaluating CarbonQuest across all core user flows, security checks, and blockchain integrations.

---

## ⚡ Pre-Flight Verification

Ensure the local environment is running before starting the demo:

1. **PostgreSQL Database**:
   ```bash
   docker ps | grep carbonquest-postgres
   # Output should confirm container is "Up" on port 5432
   ```

2. **Backend Express API**:
   ```bash
   curl -s http://192.168.0.105:5001/api/health
   # Expected response: {"status":"healthy","database":"connected",...}
   ```

3. **Mobile Expo Development Client**:
   ```bash
   npx expo start
   ```

---

## 🧭 Evaluation Scenario 1: Standard User Journey

### Objective:
Demonstrate activity submission, photo evidence capture, real-time database persistence, and user dashboard analytics.

1. **Open the Mobile App**:
   - The app opens to the **Overview** dashboard.
   - Notice the green status badge at the top: `PostgreSQL Database Connected` (pointing to `http://192.168.0.105:5001/api`).
   - Notice the live statistics: `Verified Activities` and `Total in Database` reflect actual PostgreSQL records.

2. **Submit a New Environmental Activity**:
   - Tap the floating action button or **Submit Activity** under *Quick Actions*.
   - Fill out the green activity form:
     - **Category**: Select *Clean Energy Generation* or *Tree Plantation*.
     - **Title**: `Solar Array Installation Block C`
     - **Description**: `Installed 4 new 400W monocrystalline photovoltaic panels on community center rooftop.`
     - **Location**: `Community Solar Hub, Sector 9`
     - **Date**: Today's date (or tap "Today").
     - **Photo Evidence**: Tap "Take Photo" or "Select from Gallery" to attach evidence.
   - Tap **Submit Activity to Registry**.
   - Observe the instant success feedback and return to the dashboard.
   - The newly submitted activity immediately appears at the top of the **Recent Eco Activities** feed with status `Pending Verification`.

3. **Inspect Activity Details**:
   - Tap on the newly submitted activity card.
   - The modal reveals:
     - Full submission description.
     - Attached photographic evidence preview.
     - Verification status: `PENDING VERIFICATION`.
     - Ethereum Sepolia Ledger section: `NOT SUBMITTED` or `PENDING ANCHORING`.

---

## 🛡️ Evaluation Scenario 2: Role-Based Access Control (RBAC) Enforcement

### Objective:
Verify that standard users cannot bypass authorization to access the verifier dashboard or invoke verification APIs.

1. **Verify UI Protection**:
   - In the bottom navigation bar, tap the **Profile** tab.
   - Observe that the active account is **Alex Rivers** (`alex.rivers@carbonquest.eco`, Role: `USER`).
   - Notice that the **Verifier Portal** action button is completely absent.

2. **Verify API Protection (Direct Request Test)**:
   - In your terminal, attempt to query the verifier pending queue as Alex Rivers:
     ```bash
     cd backend && node -e '
     const jwt = require("jsonwebtoken");
     require("dotenv").config();
     const token = jwt.sign({ id: "user-demo-1", email: "alex.rivers@carbonquest.eco", role: "USER" }, process.env.JWT_SECRET);
     fetch("http://localhost:5001/api/verification/pending", {
       headers: { Authorization: "Bearer " + token }
     }).then(r => r.json()).then(console.log);
     '
     ```
   - **Expected Output**:
     ```json
     {
       "success": false,
       "error": {
         "code": "FORBIDDEN",
         "message": "Access denied: Required role VERIFIER"
       }
     }
     ```
   - Status code: `HTTP 403 Forbidden`. The API strictly enforces role authorization.

---

## ⚖️ Evaluation Scenario 3: Verifier & Auditor Journey

### Objective:
Demonstrate the auditor review workflow, conflict of interest guard, and the two-phase approval/rejection mechanism.

1. **Switch to Auditor Identity**:
   - On the **Profile** tab in the mobile app, locate the *Role & Access Control (RBAC)* section.
   - Tap **Sign in as Green Auditor (VERIFIER)**.
   - The UI immediately updates:
     - Avatar changes to the Green Shield icon.
     - Role badge displays `Role: VERIFIER`.
     - The **Registry Verifier Portal Active** card appears with the button **Open Verifier Portal**.

2. **Open Verifier Portal**:
   - Tap **Open Verifier Portal**.
   - Observe the portal metrics:
     - `Pending Audit`: Real-time count of activities awaiting decision.
     - `Approved`: Count of validated green actions.
     - `Rejected`: Count of rejected submissions.
     - **Ethereum Sepolia Ledger Card**: Displays live status of the dedicated backend signer (`0xa323...3Dfc`) and contract (`0xA7Aea...Eea18`).

3. **Test Conflict of Interest Guard**:
   - If an activity in the queue was submitted by `auditor@carbonquest.eco`, notice the badge: `Your Activity (Read-Only)`.
   - The "Inspect & Decide" button is disabled with the note: *"Conflict of Interest: Verifiers cannot review their own submissions."*

4. **Approve a Green Activity**:
   - Tap **Inspect & Decide** on an activity submitted by another user (e.g. Alex Rivers).
   - Review the details and evidence photo.
   - Tap **Approve Activity**.
   - Enter optional auditor remarks: `GPS coordinates verified against solar registry.`
   - Tap **Confirm & Log Approval**.
   - The activity is instantly approved in PostgreSQL.

5. **Test Rejection with Mandatory Reason**:
   - Tap **Inspect & Decide** on another pending item.
   - Tap **Reject...**.
   - Try tapping "Confirm Rejection" without typing a reason:
     - Notice the validation error: *"A meaningful rejection reason (minimum 5 characters) is mandatory."*
   - Enter reason: `Insufficient photo evidence provided. Sapling count cannot be verified.`
   - Tap **Confirm Rejection**.
   - The activity is moved to `REJECTED` status and an immutable audit log is recorded in PostgreSQL.

---

## ⛓️ Evaluation Scenario 4: Ethereum Web3 Ledger & Sepolia Contract

### Objective:
Demonstrate the live on-chain contract, cryptographic evidence proof, and Sepolia testnet integration.

1. **Open the Ethereum Tab**:
   - In the bottom navigation bar, tap the **Ethereum** tab.
   - Review the live deployment details:
     - **Contract Name**: `CarbonQuestRegistry`
     - **Network**: Ethereum Sepolia (Chain ID: `11155111`)
     - **Contract Address**: `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`
     - **Backend Signer**: `0xa32322597d3c2799df48c194077aC1C393323Dfc`
     - **Evidence Proof**: `Keccak-256 (Raw Binary Bytes)`
   - Tap **View Contract on Etherscan**:
     - Opens [`https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`](https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18) in the browser, showing the source-verified contract bytecode and ABI.

2. **Verify Two-Phase Audit Separation**:
   - Return to the **Overview** tab.
   - Tap the activity approved in Scenario 3.
   - Review the **ETHEREUM SEPOLIA LEDGER** section:
     - Status shows `PENDING ANCHORING` or `ANCHORING FAILED` with clear diagnostic notes.
     - Crucially, the activity's `APPROVED` status in PostgreSQL is fully intact!
     - The platform never fabricates fake transaction hashes.

---

## 🔁 Evaluation Scenario 5: Fault-Tolerant Blockchain Retry

### Objective:
Verify that the platform supports safe, idempotent retry for on-chain anchoring without duplicating records.

- In your terminal, run the safe retry endpoint:
  ```bash
  cd backend && node -e '
  const jwt = require("jsonwebtoken");
  require("dotenv").config();
  const token = jwt.sign({ id: "user-auditor-1", email: "auditor@carbonquest.eco", role: "VERIFIER" }, process.env.JWT_SECRET);
  fetch("http://localhost:5001/api/verification/activities/act-seed-1/retry-blockchain", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({})
  }).then(r => r.json()).then(console.log);
  '
  ```
- The backend checks for existing confirmations, extracts candidate evidence, and safely updates the blockchain audit fields without rolling back the approved activity.

---

## 🦊 Evaluation Scenario 6: MetaMask Web3 Wallet & Signed Nonce Authentication

### Objective:
Demonstrate official `@metamask/connect-evm` wallet connection, Sepolia network detection, single-use challenge signing, backend cryptographic signature verification, replay protection, and disconnect.

1. **Connect MetaMask in Profile or Web3 Tab**:
   - In the mobile app, navigate to the **Profile** tab (or **Ethereum** tab).
   - Under the **MetaMask Web3 Wallet** section, tap **Connect MetaMask**.
   - Deep linking invokes MetaMask Mobile to authorize connection.
   - The app detects the active account address and verifies the network is **Ethereum Sepolia (Chain ID 11155111)**.
   - If connected to any other chain, a warning prompts: *"Unsupported Network Detected. Switch to Ethereum Sepolia."*

2. **Cryptographic Challenge-Response Verification**:
   - The backend generates a single-use random nonce challenge (`POST /api/auth/wallet/challenge`).
   - MetaMask prompts the user with `personal_sign` containing user ID, target address, nonce, and expiration.
   - The user signs the challenge (zero gas cost).
   - The signature is submitted to `POST /api/auth/wallet/verify`.
   - The backend uses `ethers.verifyMessage` to recover the signer address, asserts address match, marks the nonce consumed (preventing replay attacks), and associates the verified public address with the user record in PostgreSQL.
   - The status immediately updates to: `Connected` with badge `Verified & Linked`.

3. **Disconnecting the Wallet**:
   - Tap **Disconnect Wallet**.
   - The app issues `POST /api/auth/wallet/disconnect`, removes the address in PostgreSQL, clears local storage, and resets connection state to `Disconnected`.

---

## 🏛️ Evaluation Scenario 7: Administrator Operations & Governance Console

### Objective:
Demonstrate the comprehensive admin management suite: promoting/demoting user roles, auditing verifiers, reviewing all activities, administratively revoking an activity approval with a mandatory reason, and monitoring the smart contract on-chain ledger.

1. **Switch to Administrator Identity**:
   - On the **Profile** tab in the mobile app, locate the *Role & Access Control (RBAC)* card.
   - Tap **Sign in as Registry Admin (ADMIN)** (or log in as `admin@carbonquest.eco` / `admin123` via `/login`).
   - Notice the UI updates:
     - Avatar changes to the Golden Key icon.
     - Badge displays `Administrator` and `Role: ADMIN`.
     - The **Admin Operations Console Active** card appears with the button **Open Admin Console**.

2. **Open the Admin Console**:
   - Tap **Open Admin Console**.
   - Observe the 4 dedicated administration tabs:
     - **Users & Roles**: View all users, roles, submission counts, and verifications count.
     - **Verifiers**: Performance audit cards showing each verifier's total reviews, approvals, rejections, and linked wallet.
     - **Activities**: Global activity monitoring across all statuses (`ALL`, `PENDING`, `APPROVED`, `REJECTED`, `ON_CHAIN`).
     - **Blockchain Audit**: Live smart contract metadata, Sepolia contract address, dedicated signer balance, and counters.

3. **Promote / Demote User Roles**:
   - Under the **Users & Roles** tab, locate **Alex Rivers**.
   - Tap **Promote to VERIFIER**.
   - The user's role is immediately updated in PostgreSQL, granting verification privileges.
   - Tap **Demote to USER** to return the user to standard access.
   - Try demoting the Administrator: The API guards against demoting the sole administrator account.

4. **Revoke an Activity Approval with Mandatory Reason**:
   - Switch to the **Activities** tab in the Admin Console.
   - Locate an approved activity (e.g., `Solar Array Installation` or `Community Solar Rooftop`).
   - Tap **Revoke Approval**.
   - A modal appears prompting for a mandatory revocation reason:
     - Try submitting with empty or whitespace-only reason: rejected with validation error *"Reason must be at least 5 characters"*.
     - Enter valid reason: `Post-installation audit revealed overlapping subsidy claim under municipal program.`
     - Tap **Confirm Revocation**.
   - The activity is revoked: its status updates to `REJECTED` in PostgreSQL, an audit entry is appended, and all original photo evidence and details remain preserved.

---

## 📱 Physical Android Testing on Oppo F31

To test the mobile app on an Oppo F31 Android device:

### Option A: Expo Go (Development Testing)
1. Ensure your Oppo F31 is on the same local Wi-Fi network (`192.168.0.105`).
2. Install **Expo Go** from Google Play Store on your Oppo F31.
3. In the project root, start Expo:
   ```bash
   npx expo start
   ```
4. Scan the displayed QR code with your Oppo F31 camera or Expo Go.

### Option B: Custom Android APK / Dev Client Build
For testing with full native deep linking and native polyfill modules:
```bash
# 1. Enable USB Debugging in Oppo F31 Developer Options
# Connect device via USB and verify ADB connection:
adb devices

# 2. Run directly on connected Oppo F31:
npx expo run:android --device

# 3. Alternatively, generate an installable standalone APK via EAS:
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
*The resulting `.apk` can be downloaded and installed directly on the Oppo F31.*

