# 📚 CarbonQuest REST API Specification & Developer Documentation

> Complete API reference for the CarbonQuest Backend Service.  
> Base URL: `http://localhost:5001/api` or `http://192.168.0.105:5001/api`  
> All requests and responses communicate via JSON (`Content-Type: application/json`).

---

## 📑 Table of Contents

1. [Standard Response & Error Conventions](#1-standard-response--error-conventions)
2. [Role-Based Access Control (RBAC)](#2-role-based-access-control-rbac)
3. [Health & System Status](#3-health--system-status)
4. [Authentication & User Accounts](#4-authentication--user-accounts)
5. [Web3 Wallet & Challenge Authentication](#5-web3-wallet--challenge-authentication)
6. [Environmental Activities Module](#6-environmental-activities-module)
7. [Verifier Portal & Blockchain Anchoring](#7-verifier-portal--blockchain-anchoring)
8. [Administrator Operations & Audit Ledger](#8-administrator-operations--audit-ledger)

---

## 1. Standard Response & Error Conventions

### Success Response Format
```json
{
  "success": true,
  "message": "Optional human-readable success description",
  "data": { ... }
}
```

### Error Response Format
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE_STRING",
    "message": "Human-readable description of what failed",
    "details": [ ... ]
  }
}
```

### Standard HTTP Status Codes
| Status Code | Meaning | Usage |
|---|---|---|
| `200 OK` | Request succeeded | Read and update operations |
| `201 Created` | Resource created | Registrations, activity submissions, audit decisions |
| `400 Bad Request` | Validation failure | Missing required fields, invalid UUID, empty reason string |
| `401 Unauthorized` | Missing / Invalid Token | Expired JWT, tampered bearer header |
| `403 Forbidden` | Insufficient Permissions | User attempting Verifier or Admin action; verifier self-auditing |
| `404 Not Found` | Resource Missing | Non-existent user, activity, or transaction |
| `409 Conflict` | Conflict Detected | Duplicate email, wallet already linked to another account |
| `500 Server Error` | Internal Failure | Unexpected exception, database connection failure |

---

## 2. Role-Based Access Control (RBAC)

CarbonQuest defines three strictly hierarchical roles:

| Role | Hierarchy Level | Capabilities |
|---|---|---|
| `USER` | Tier 1 | Submit activities, inspect personal history, connect personal wallet. Cannot access verifier or admin endpoints. |
| `VERIFIER` | Tier 2 | Audit pending queue, review photo evidence, approve/reject activities, retry on-chain anchoring. Protected from conflict of interest. |
| `ADMIN` | Tier 3 | Promote/demote user roles, audit verifier performance, view complete blockchain ledger, administratively revoke activity approvals with mandatory reason. |

### Authentication Header
Protected endpoints require an `Authorization` header containing a valid signed JWT:
```http
Authorization: Bearer <jwt_token_string>
```

---

## 3. Health & System Status

### `GET /api/health`
Check the health status of the API server, database connectivity, and blockchain connection.

- **Auth Required**: No (Public)
- **Response `200 OK`**:
```json
{
  "status": "healthy",
  "timestamp": "2026-11-22T15:30:00.000Z",
  "database": "connected",
  "service": "carbonquest-backend",
  "version": "1.0.0"
}
```

---

## 4. Authentication & User Accounts

### `POST /api/auth/register`
Register a new user account in PostgreSQL with bcrypt password hashing.

- **Auth Required**: No (Public)
- **Request Body**:
```json
{
  "name": "Jane Cooper",
  "email": "jane.cooper@carbonquest.eco",
  "password": "securepassword123",
  "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949"
}
```
- **Validation Rules**:
  - `name`: Min 2 characters.
  - `email`: Valid email syntax. Unique across database.
  - `password`: Min 6 characters. Hashed via bcrypt with salt rounds = 10.
  - `walletAddress`: Optional Ethereum `0x` 40-hex-character address.
- **Response `201 Created`**:
```json
{
  "success": true,
  "message": "User registered successfully",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "c7f99b1e-45fa-4c28-98e3-0d31b0a70192",
    "name": "Jane Cooper",
    "email": "jane.cooper@carbonquest.eco",
    "role": "USER",
    "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949"
  }
}
```

### `POST /api/auth/login`
Authenticate with email and password to receive a JWT session token.

- **Auth Required**: No (Public)
- **Request Body**:
```json
{
  "email": "alex.rivers@carbonquest.eco",
  "password": "user123"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user-demo-1",
    "name": "Alex Rivers",
    "email": "alex.rivers@carbonquest.eco",
    "role": "USER",
    "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949"
  }
}
```

### `GET /api/auth/me`
Retrieve profile of currently authenticated session.

- **Auth Required**: Yes (`USER`, `VERIFIER`, or `ADMIN`)
- **Response `200 OK`**:
```json
{
  "success": true,
  "user": {
    "id": "user-demo-1",
    "name": "Alex Rivers",
    "email": "alex.rivers@carbonquest.eco",
    "role": "USER",
    "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949",
    "createdAt": "2026-11-20T10:00:00.000Z"
  }
}
```

---

## 5. Web3 Wallet & Challenge Authentication

### `POST /api/auth/wallet/challenge`
Generate a single-use, time-bound cryptographic nonce challenge formatted according to EIP-4361 (SIWE style) for MetaMask personal signing.

- **Auth Required**: Yes
- **Request Body**:
```json
{
  "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "challenge": {
    "nonce": "a4f89d31c2e78b10f54b67d9301e54ca876b29104fae870192d7b165c391f4e0",
    "message": "CarbonQuest Verification: Sign to link wallet 0x71C5698b259E1882d921B7208E776F6b37775949 to account user-demo-1. Nonce: a4f89d31... Expires: 2026-11-22T15:40:00.000Z",
    "expiresAt": "2026-11-22T15:40:00.000Z"
  }
}
```

### `POST /api/auth/wallet/verify`
Verify the signed cryptographic challenge, recover signer address via `ethers.verifyMessage`, consume nonce (replay protection), and associate the wallet with the user account.

- **Auth Required**: Yes
- **Request Body**:
```json
{
  "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949",
  "signature": "0x30450221008f...b29101",
  "nonce": "a4f89d31c2e78b10f54b67d9301e54ca876b29104fae870192d7b165c391f4e0"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Wallet verified and linked successfully",
  "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949"
}
```

### `POST /api/auth/wallet/disconnect`
Unlink user's associated wallet address.

- **Auth Required**: Yes
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Wallet disconnected successfully"
}
```

---

## 6. Environmental Activities Module

### `GET /api/activities`
Retrieve public green activity feed with optional filtering.

- **Auth Required**: No (Public)
- **Query Parameters**:
  - `status` (optional): `PENDING` | `APPROVED` | `REJECTED`
  - `category` (optional): Filter by category identifier
  - `limit` (optional): Max records (default: 50)
- **Response `200 OK`**:
```json
{
  "success": true,
  "count": 16,
  "data": [
    {
      "id": "act-seed-1",
      "userId": "user-demo-1",
      "title": "Community Solar Rooftop Phase 1",
      "description": "Installed 12 kW solar photovoltaic rooftop installation",
      "category": "CLEAN_ENERGY",
      "location": "Indiranagar Eco Hub, Bangalore",
      "activityDate": "2026-11-18T10:00:00.000Z",
      "evidenceImageUrl": "https://images.unsplash.com/photo-1509391365360-2e959784a276",
      "status": "APPROVED",
      "blockchainStatus": "PENDING",
      "onChainActivityId": "0x2c4e...",
      "evidenceHash": "0x5a1b...",
      "categoryHash": "0x7f3d...",
      "transactionHash": null,
      "createdAt": "2026-11-18T10:30:00.000Z"
    }
  ]
}
```

### `POST /api/activities`
Submit a new environmental activity. Status is strictly forced to `PENDING`. Computes Keccak-256 evidence hash on raw binary bytes if `evidenceBase64` is supplied.

- **Auth Required**: Yes (`USER`, `VERIFIER`, or `ADMIN`)
- **Request Body**:
```json
{
  "userId": "user-demo-1",
  "title": "Rooftop Rainwater Harvesting Tank",
  "description": "Constructed 2,000-liter rainwater filtration and recharge well.",
  "category": "WATER_CONSERVATION",
  "location": "Koramangala Block 4, Bangalore",
  "activityDate": "2026-11-22T09:00:00.000Z",
  "evidenceImageUrl": null,
  "evidenceBase64": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
}
```
- **Response `201 Created`**:
```json
{
  "success": true,
  "message": "Activity submitted successfully and is pending verification",
  "data": {
    "id": "f83a45c9-9401-4ec4-bc32-1209384bb21a",
    "title": "Rooftop Rainwater Harvesting Tank",
    "category": "WATER_CONSERVATION",
    "status": "PENDING",
    "blockchainStatus": "NOT_SUBMITTED",
    "evidenceHash": "0x3b1c67e9f4a2...",
    "categoryHash": "0x89e2f4a1...",
    "createdAt": "2026-11-22T15:35:00.000Z"
  }
}
```

### `GET /api/activities/:id`
Fetch detailed view of a single activity including verifications and blockchain anchoring status.

- **Auth Required**: No (Public)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "id": "act-seed-1",
    "title": "Community Solar Rooftop Phase 1",
    "status": "APPROVED",
    "blockchainStatus": "PENDING",
    "user": {
      "id": "user-demo-1",
      "name": "Alex Rivers",
      "email": "alex.rivers@carbonquest.eco"
    },
    "verifications": [
      {
        "id": "ver-seed-1",
        "decision": "APPROVED",
        "remarks": "Inverter serial numbers and meter export logs verified against BESCOM portal.",
        "verifiedAt": "2026-11-19T14:30:00.000Z"
      }
    ]
  }
}
```

---

## 7. Verifier Portal & Blockchain Anchoring

### `GET /api/verification/stats`
Auditor portal summary counters.

- **Auth Required**: Yes (`VERIFIER` or `ADMIN`)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "pendingCount": 4,
    "approvedCount": 11,
    "rejectedCount": 1,
    "totalCount": 16,
    "blockchain": {
      "confirmed": 0,
      "pending": 8,
      "failed": 3,
      "notSubmitted": 5
    }
  }
}
```

### `GET /api/verification/pending`
Retrieve queue of activities awaiting auditor review.

- **Auth Required**: Yes (`VERIFIER` or `ADMIN`)
- **Response `200 OK`**: Array of activities with status `PENDING`.

### `POST /api/verification/activities/:id/approve`
Approve an activity (Two-Phase Audit flow). Phase 1: PostgreSQL status set to `APPROVED`. Phase 2: Attempts on-chain anchoring via dedicated signer.

- **Auth Required**: Yes (`VERIFIER` or `ADMIN`)
- **Conflict of Interest Protection**: Fails with `HTTP 403` if verifier is the submitter.
- **Request Body**:
```json
{
  "remarks": "Verified photo evidence against local solar generation telemetry."
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Activity approved successfully. Blockchain transaction submitted.",
  "data": {
    "activity": {
      "id": "act-seed-1",
      "status": "APPROVED",
      "blockchainStatus": "PENDING"
    },
    "blockchain": {
      "submitted": true,
      "status": "PENDING",
      "contractAddress": "0xA7Aea333BE136163871DD2c98a0fA15e767Eea18",
      "chainId": 11155111
    }
  }
}
```

### `POST /api/verification/activities/:id/reject`
Reject an activity submission. Requires a mandatory rejection reason string.

- **Auth Required**: Yes (`VERIFIER` or `ADMIN`)
- **Validation**: `remarks` must be non-empty and at least 5 characters.
- **Request Body**:
```json
{
  "remarks": "Incomplete photo documentation. GPS coordinates missing from EXIF metadata."
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Activity rejected with audit trail preserved.",
  "data": {
    "id": "act-seed-3",
    "status": "REJECTED"
  }
}
```

### `POST /api/verification/activities/:id/retry-blockchain`
Idempotently retries blockchain anchoring for an approved activity without modifying database approval status.

- **Auth Required**: Yes (`VERIFIER` or `ADMIN`)
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Blockchain anchoring retry initiated",
  "blockchainStatus": "PENDING"
}
```

### `GET /api/verification/blockchain/status`
Returns live status of Sepolia connection, dedicated backend signer, and contract authorization.

- **Auth Required**: Yes (`VERIFIER` or `ADMIN`)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "connected": true,
    "chainId": 11155111,
    "contractAddress": "0xA7Aea333BE136163871DD2c98a0fA15e767Eea18",
    "signerAddress": "0xa32322597d3c2799df48c194077aC1C393323Dfc",
    "isSignerAuthorized": false,
    "signerBalanceEth": "0.043587845993156108",
    "readyForTransactions": false
  }
}
```

---

## 8. Administrator Operations & Audit Ledger

Protected exclusively by `requireRole(Role.ADMIN)`.

### `GET /api/admin/users`
List all users with roles, submission counts, and verification audit counts.

- **Auth Required**: Yes (`ADMIN` role only)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": [
    {
      "id": "user-demo-1",
      "name": "Alex Rivers",
      "email": "alex.rivers@carbonquest.eco",
      "role": "USER",
      "walletAddress": "0x71C5698b259E1882d921B7208E776F6b37775949",
      "_count": { "activities": 14, "verifications": 0 }
    },
    {
      "id": "user-auditor-1",
      "name": "Green Registry Auditor",
      "email": "auditor@carbonquest.eco",
      "role": "VERIFIER",
      "walletAddress": "0x5C81dEa1551660338b6e12062E002C05E9630A3F",
      "_count": { "activities": 2, "verifications": 9 }
    },
    {
      "id": "user-admin-1",
      "name": "Registry Administrator",
      "email": "admin@carbonquest.eco",
      "role": "ADMIN",
      "walletAddress": "0x21645a744D4cdacE2946B6047c2Acf2bd216313b",
      "_count": { "activities": 0, "verifications": 0 }
    }
  ]
}
```

### `PATCH /api/admin/users/:id/role`
Promote or demote a user role between `USER`, `VERIFIER`, or `ADMIN`. Guards against demoting the final system administrator.

- **Auth Required**: Yes (`ADMIN` role only)
- **Request Body**:
```json
{
  "role": "VERIFIER"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "User role updated successfully to VERIFIER",
  "data": {
    "id": "user-demo-1",
    "name": "Alex Rivers",
    "role": "VERIFIER"
  }
}
```

### `GET /api/admin/verifiers`
Audit verifier performance, showing approval rates, rejection totals, and activity metrics.

- **Auth Required**: Yes (`ADMIN` role only)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": [
    {
      "id": "user-auditor-1",
      "name": "Green Registry Auditor",
      "email": "auditor@carbonquest.eco",
      "walletAddress": "0x5C81dEa1551660338b6e12062E002C05E9630A3F",
      "totalVerifications": 9,
      "approvedCount": 8,
      "rejectedCount": 1
    }
  ]
}
```

### `GET /api/admin/activities`
Global activity monitoring across all statuses.

- **Auth Required**: Yes (`ADMIN` role only)
- **Query Parameters**:
  - `status`: Optional filter (`PENDING` | `APPROVED` | `REJECTED`)
  - `blockchainStatus`: Optional filter (`CONFIRMED` | `PENDING` | `FAILED` | `NOT_SUBMITTED`)

### `GET /api/admin/verifications`
Complete audit ledger detailing every verification decision, remarks, auditor ID, and timestamp.

- **Auth Required**: Yes (`ADMIN` role only)
- **Response `200 OK`**: Array of all verification log records.

### `GET /api/admin/blockchain/audit`
Comprehensive smart contract audit including contract address, deployer, dedicated signer status, ETH balance, and breakdown of on-chain states.

- **Auth Required**: Yes (`ADMIN` role only)
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "contract": {
      "address": "0xA7Aea333BE136163871DD2c98a0fA15e767Eea18",
      "chainId": 11155111,
      "network": "Ethereum Sepolia"
    },
    "signer": {
      "address": "0xa32322597d3c2799df48c194077aC1C393323Dfc",
      "balanceEth": "0.043587845993156108",
      "isAuthorized": false
    },
    "activities": {
      "total": 16,
      "confirmed": 0,
      "pending": 8,
      "failed": 3,
      "notSubmitted": 5
    }
  }
}
```

### `POST /api/admin/activities/:id/revoke-approval`
Administrative revocation of an activity approval with mandatory reason string. Reverts activity status to `REJECTED`, creates an audit log, and preserves all original submission details.

- **Auth Required**: Yes (`ADMIN` role only)
- **Validation**: `reason` string must be non-empty and at least 5 characters.
- **Request Body**:
```json
{
  "reason": "Post-audit discovered duplicate installation certificate submitted under another project."
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Activity approval successfully revoked with audit trail",
  "data": {
    "id": "act-seed-1",
    "title": "Community Solar Rooftop Phase 1",
    "status": "REJECTED",
    "revocationReason": "Post-audit discovered duplicate installation certificate..."
  }
}
```
