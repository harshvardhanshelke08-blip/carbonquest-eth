# CarbonQuest Solidity Smart Contracts

Ethereum smart contracts for the CarbonQuest on-chain environmental activity registry.

## 1. Overview & Technology Stack

The `CarbonQuestRegistry` smart contract provides an auditable, decentralized ledger of approved environmental activities. Approved activities are anchored on Ethereum using cryptographic hashes (`bytes32`) to guarantee data integrity while strictly preserving user privacy (zero PII on-chain).

- **Solidity Version**: `0.8.24` (EVM Target: `cancun`)
- **Framework**: Hardhat `2.22.18`
- **Security & Standards**: OpenZeppelin Contracts `5.2.0` (`AccessControl`)
- **Testing & Tooling**: `@nomicfoundation/hardhat-toolbox` (Ethers v6, Chai, Mocha)
- **Networks**: Local Hardhat in-memory network (`31337`), Ethereum Sepolia Testnet (`11155111`)

---

## 2. Smart Contract Architecture (`CarbonQuestRegistry.sol`)

### Roles & Access Control
- `DEFAULT_ADMIN_ROLE`: Granted to the contract deployer. Only the administrator can authorize or revoke verifier addresses, or revoke an approved activity in dispute/compliance cases.
- `VERIFIER_ROLE`: Granted to authorized environmental auditor wallet addresses. Only authorized verifier wallets can call `recordApprovedActivity`.

### Activity Record Struct
```solidity
struct ActivityRecord {
    bytes32 activityId;      // Keccak256 hash of the unique activity UUID
    bytes32 evidenceHash;    // Keccak256 hash of the raw evidence file bytes
    bytes32 categoryHash;    // Keccak256 hash of the environmental activity category
    address verifier;        // Ethereum wallet address of the authorizing verifier
    uint256 timestamp;       // Block timestamp of on-chain registration
    bool isApproved;         // True if currently valid and approved
    bool isRegistered;       // True if registered (prevents duplicates)
}
```

### Core Functions

| Function | Access | Description |
|---|---|---|
| `authorizeVerifier(address verifier)` | Admin | Grants `VERIFIER_ROLE` to an auditor address. Emits `VerifierAuthorized`. |
| `revokeVerifier(address verifier)` | Admin | Revokes `VERIFIER_ROLE` from an auditor address. Emits `VerifierRevoked`. |
| `recordApprovedActivity(bytes32 activityId, bytes32 evidenceHash, bytes32 categoryHash)` | Verifier | Records an approved activity on-chain. Enforces non-empty hashes and prevents duplicate IDs. Emits `ActivityRecorded`. |
| `revokeActivityApproval(bytes32 activityId, string reason)` | Admin | Revokes an existing activity approval while preserving historical records. Emits `ActivityApprovalRevoked`. |
| `isActivityRegistered(bytes32 activityId)` | Public View | Returns `true` if the activity exists in the ledger. |
| `isActivityApproved(bytes32 activityId)` | Public View | Returns `true` if the activity is registered and not revoked. |
| `getActivityRecord(bytes32 activityId)` | Public View | Returns the complete `ActivityRecord` struct. |
| `isVerifier(address account)` | Public View | Returns `true` if an address holds `VERIFIER_ROLE`. |
| `getTotalActivitiesCount()` | Public View | Returns the total count of registered activities. |
| `getActivityIdAtIndex(uint256 index)` | Public View | Returns the activity ID at a specific array index. |

---

## 3. Cryptographic Evidence Hashing (`utils/evidenceHasher.ts`)

To ensure evidence integrity without storing large or sensitive files on Ethereum:
1. The raw binary bytes of the evidence photo/file are hashed using **Keccak-256**:
   ```ts
   import { hashEvidenceBytes } from "./utils/evidenceHasher";
   const evidenceHash = hashEvidenceBytes(fileBuffer); // 0x... (bytes32)
   ```
2. The hash is anchored on Ethereum during activity verification.
3. Anyone can verify the authenticity of an off-chain evidence file by rehashing its bytes and comparing against the on-chain `evidenceHash`.
4. No local file paths (`file://...`) or URLs are hashed; only actual raw file bytes.

---

## 4. Running Automated Tests

Run the test suite covering deployment, access control, registration, duplicate protection, empty hash rejection, and revocation:

```bash
cd contracts
npm test
```

### Test Coverage Summary (26/26 Passing)
- Contract deployment and deployer admin role
- Verifier authorization and revocation by admin
- Unauthorized verifier authorization and revocation rejected
- Successful activity registration by authorized verifiers
- Unauthorized caller and revoked verifier registration rejected
- Duplicate activity ID registration rejected
- Empty `activityId`, `evidenceHash`, or `categoryHash` rejected
- Accurate record retrieval and verifier address verification
- Querying unregistered activities reverts
- Controlled activity revocation with audit reason
- Non-admin revocation rejected
- Revocation of unregistered or already-revoked activities rejected
- Correct emission of all contract events (`VerifierAuthorized`, `VerifierRevoked`, `ActivityRecorded`, `ActivityApprovalRevoked`)
- Evidence hasher utility verification with raw binary buffers

---

## 5. Deployment Guide (Ethereum Sepolia & Local)

### Pre-Deployment Safety Verification
The deployment script (`scripts/deploy.ts`) executes strict safety assertions before submitting any on-chain transaction:
1. **Private Key Presence**: Halts immediately if `SEPOLIA_PRIVATE_KEY` is missing or contains placeholder values.
2. **Chain ID Verification**: Confirms the connected RPC reports chain ID `11155111` for Sepolia before proceeding.
3. **Deployer Account Guard**: Validates that an authorized signer account is configured for the target network.
4. **Gas Balance Sufficiency**: Simulates contract creation to calculate real estimated deployment gas (+20% safety margin) and verifies the deployer has sufficient ETH balance.
5. **Artifacts & ABI Preservation**: Automatically records deployment metadata, transaction hash, and embedded contract ABI to `contracts/deployments/<network>.json`, while synchronizing standalone ABI to `contracts/abi/CarbonQuestRegistry.json`.

### Local Deployment (Hardhat Network)
```bash
# In-memory Hardhat network
npx hardhat run scripts/deploy.ts

# Or against a running local Hardhat node (http://127.0.0.1:8545)
npm run deploy:local
```

### Ethereum Sepolia Testnet Deployment
```bash
# 1. Copy environment template
cp .env.example .env

# 2. Configure credentials in .env:
#    SEPOLIA_RPC_URL="https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY"
#    SEPOLIA_PRIVATE_KEY="your_64_char_hex_private_key"
#    ETHERSCAN_API_KEY="your_etherscan_api_key"

# 3. Execute Sepolia deployment script
npm run deploy:sepolia
```

### ABI Storage Locations
- **Deployment Artifact (with ABI)**: `contracts/deployments/<network>.json` (contains `contractAddress`, `transactionHash`, `blockNumber`, and full `abi` array)
- **Standalone ABI**: `contracts/abi/CarbonQuestRegistry.json`
- **Full Hardhat Artifact**: `contracts/artifacts/contracts/CarbonQuestRegistry.sol/CarbonQuestRegistry.json`

### Step 3: Verify on Etherscan (Sepolia Only)
```bash
npx hardhat verify --network sepolia <DEPLOYED_CONTRACT_ADDRESS>
```
