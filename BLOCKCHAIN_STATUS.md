# ⛓️ CarbonQuest Ethereum Sepolia Blockchain Status Report

**Status Timestamp**: 2026-11-22  
**Target Network**: Ethereum Sepolia Testnet (EIP-155 Chain ID: `11155111`)

---

## 1. Deployed Smart Contract Summary

| Attribute | On-Chain Value |
|---|---|
| **Contract Name** | `CarbonQuestRegistry` |
| **Contract Address** | `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18` |
| **Network** | Ethereum Sepolia Testnet |
| **Chain ID** | `11155111` |
| **Bytecode Status** | Deployed & Source Verified on Etherscan |
| **Etherscan URL** | [https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18](https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18) |
| **Solidity Version** | `0.8.24` (EVM: `cancun`) |
| **Access Control** | OpenZeppelin `AccessControl` (`DEFAULT_ADMIN_ROLE`, `VERIFIER_ROLE`) |

---

## 2. Participant Wallet Addresses & On-Chain Roles

### 2.1 Administrator & Deployer Account
- **Address**: `0x21645a744D4cdacE2946B6047c2Acf2bd216313b`
- **Role**: Holds `DEFAULT_ADMIN_ROLE` (Contract Owner).
- **Permissions**: Can authorize new verifiers, revoke verifiers, and revoke activity approvals with cause.
- **Key Source**: Loaded securely via `SEPOLIA_PRIVATE_KEY` in `contracts/.env`.

### 2.2 Dedicated Backend Signer Account
- **Address**: `0xa32322597d3c2799df48c194077aC1C393323Dfc`
- **Current Balance**: `0.043587845993156108 ETH` (Fully funded for gas).
- **Role**: Target for `VERIFIER_ROLE`.
- **Current Authorization Status**: **Pending Admin Gas Execution**.
  - `contract.isVerifier("0xa32322597d3c2799df48c194077aC1C393323Dfc")` currently returns `false`.
  - The backend server detects this accurately and records approvals in PostgreSQL with blockchain status `FAILED` or `PENDING` ("Signer not authorized"), preserving database approvals.
- **Key Source**: Loaded securely via `BLOCKCHAIN_SIGNER_PRIVATE_KEY` in `backend/.env`.

---

## 3. Two-Phase Audit Behavior Under Pending Authorization

CarbonQuest's two-phase audit architecture guarantees that the platform functions gracefully even before the administrator authorizes the backend signer:

1. **User Submissions**: Users can submit green activities with photo evidence at any time. Records are saved to PostgreSQL with status `PENDING`.
2. **Verifier Approvals**: Verifiers can review and approve activities in the Verifier Portal.
   - The activity is **immediately marked `APPROVED`** in PostgreSQL.
   - An immutable verification log is created.
   - The blockchain service checks `isVerifier("0xa323...")`. Since authorization is pending, it sets `blockchainStatus` to `FAILED` with the note:
     > *"Backend signer 0xa323... is not an authorized verifier on Sepolia contract 0xA7Aea... Only authorized verifiers can anchor activities."*
   - Crucially, the activity remains approved in PostgreSQL and visible in the user's dashboard!
3. **Safe Idempotent Retry**: Once authorized on-chain, any previously approved activity can be anchored immediately using the verifier retry endpoint:
   `POST /api/verification/activities/:id/retry-blockchain`.

---

## 4. Remaining Administrator Step: Execute Signer Authorization

To grant `VERIFIER_ROLE` to the new backend signer `0xa32322597d3c2799df48c194077aC1C393323Dfc` on Ethereum Sepolia, execute the authorization script once the administrator wallet (`0x2164...313b`) is funded with Sepolia gas:

### Command:
```bash
cd contracts
npx hardhat run scripts/authorize-backend-signer.ts --network sepolia
```

### Safety Protections Embedded in `authorize-backend-signer.ts`:
1. **Network Chain ID Guard**: Verifies the connected RPC is strictly Sepolia (`11155111`).
2. **Bytecode Verification**: Verifies bytecode exists at `0xA7Aea...Eea18`.
3. **Admin Role Assertion**: Verifies the caller possesses `DEFAULT_ADMIN_ROLE`.
4. **Pre-Flight Authorization Check**: Calls `isVerifier()`; if already authorized, exits without spending gas.
5. **Gas & Balance Check**: Estimates gas, applies a 20% buffer, and asserts admin balance sufficiency before sending.
6. **Post-Confirmation Verification**: Waits for 1 block confirmation and verifies `isVerifier()` returns `true`.
7. **Secret Protection**: Never logs or prints private keys.

---

## 5. Security & Privacy Audit

- **No Private Keys in Git or Frontend**: Zero private keys or seeds are committed to source control or exposed in the mobile app bundle.
- **Server-Side Isolation**: Only the backend API holds the signer key for transaction creation.
- **EVM Privacy**: Only 32-byte hashes (`activityId`, `evidenceHash`, `categoryHash`) are anchored to the blockchain, eliminating all PII from Ethereum Sepolia.
