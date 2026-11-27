# 🌱 CarbonQuest — Production Decentralized Environmental Verification Platform

> **Verifiable, decentralized proof of personal and community climate action.**  
> Powered by **React Native Expo**, **Node.js/Express**, **PostgreSQL (Prisma ORM)**, and **Solidity on Ethereum Sepolia**.

---

## 📌 Executive Summary

CarbonQuest is an enterprise-grade environmental activity verification platform that eliminates greenwashing through cryptographic evidence verification and on-chain immutability. Approved environmental actions (tree planting, clean energy generation, plastic cleanup, conservation) are independently audited by authorized verifiers and anchored to Ethereum Sepolia with Keccak-256 evidence hashing.

---

## 🛡️ Strict Role-Based Access Control (RBAC)

CarbonQuest implements exactly three strictly enforced user roles across the frontend, REST API, database, and smart contract:

| Role | Permissions & Capabilities | Restrictions |
|---|---|---|
| **`USER`** | • Register & log in<br/>• Connect & disconnect Ethereum wallets (MetaMask Desktop / Mobile / WalletConnect)<br/>• Submit environmental activities & upload evidence<br/>• View personal dashboard, history & real-time status<br/>• Submit applications for Verifier authorization (`POST /api/verifier-requests`)<br/>• Accept administrator verifier invitations with secure single-use tokens | ❌ Cannot view verifier or admin portals<br/>❌ Cannot approve or reject activities (HTTP 403)<br/>❌ Cannot modify own role or permissions<br/>❌ Cannot view another user's restricted records |
| **`VERIFIER`** | • All USER capabilities<br/>• Access Verifier Review Portal (`/verifier-portal`)<br/>• Audit assigned environmental submissions<br/>• Approve activities with optional remarks<br/>• Reject activities with **mandatory written reason** (minimum 5 characters)<br/>• Review user appeals and submit audit findings | ❌ Cannot add or remove other verifiers (HTTP 403)<br/>❌ Cannot approve own submissions (Conflict of Interest check)<br/>❌ Cannot promote themselves to ADMIN<br/>❌ Cannot access Admin Management Console |
| **`ADMIN`** | • Complete system oversight & administrative dashboard (`/admin-portal`)<br/>• Review, approve, and reject user verifier applications<br/>• Send secure, expiring 7-day verifier invitations<br/>• Remove active verifiers (immediate demotion to USER and on-chain revocation)<br/>• Configure multi-auditor majority voting thresholds<br/>• Initiate fraud investigations and permanently revoke fraudulent approvals<br/>• Inspect full tamper-evident audit trail | 🔒 Sole account authorized to manage verifiers and system security settings. Protected against unauthorized demotion. |

> **Real-Time Permission Revalidation**: Protected API routes revalidate account roles against live PostgreSQL records via `prisma.user.findUnique`. Demotions and revocations take effect immediately on subsequent requests even if an existing JWT has not expired.

---

## 🔗 Live Deployed Smart Contract (Ethereum Sepolia)

- **Contract Name**: `CarbonQuestRegistry`
- **Network**: Ethereum Sepolia Testnet (Chain ID: `11155111`)
- **Contract Address**: [`0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`](https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18)
- **Etherscan Explorer**: [View on Sepolia Etherscan](https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18)
- **Dedicated Backend Transaction Signer**: `0xa32322597d3c2799df48c194077aC1C393323Dfc` (Sepolia balance: ~0.0935 ETH)
- **Registry Administrator / Contract Deployer**: `0x21645a744D4cdacE2946B6047c2Acf2bd216313b`

---

## 👥 Authorized Production Accounts

| Account Type | Email | Default Password | Initial Role |
|---|---|---|---|
| **Registry Administrator** | `admin@carbonquest.eco` | `admin123` | `ADMIN` |
| **Authorized Verifier (Lead)** | `auditor@carbonquest.eco` | `verifier123` | `VERIFIER` |
| **Field Auditor 1** | `verifier1@carbonquest.eco` | `verifier123` | `VERIFIER` |
| **GIS Auditor 2** | `verifier2@carbonquest.eco` | `verifier123` | `VERIFIER` |
| **Biomass Auditor 3** | `verifier3@carbonquest.eco` | `verifier123` | `VERIFIER` |
| **Clean Baseline User** | `alex.rivers@carbonquest.eco` | `user123` | `USER` (0 activities) |

---

## 🚀 Local & Production Setup

### 1. Prerequisites
- Node.js v18.x or v20.x
- Docker (for local PostgreSQL database)

### 2. Database Setup
```bash
# Run PostgreSQL container
docker run -d --name carbonquest-postgres \
  -e POSTGRES_USER=carbonquest \
  -e POSTGRES_PASSWORD=carbonquest \
  -e POSTGRES_DB=carbonquest_db \
  -p 5432:5432 \
  postgres:16-alpine

# Synchronize Prisma schema
cd backend
npx prisma db push
npx prisma generate
```

### 3. Reset to Clean State (0 Activities)
```bash
# Executes clean reset removing demo submissions, fake audits, and test records
npx tsx prisma/production_reset.ts
```

### 4. Run Test Suites (54 Mandatory Tests)
```bash
# In backend/ directory:
npm test

# Runs:
# 1. Blockchain integration tests (28 tests)
# 2. Access control and RBAC security tests (26 tests)
```

### 5. Build & Run Application
```bash
# Start backend Express server (serves REST API and web build on port 5001)
cd backend && npm run dev

# Export React Native Web distribution:
cd .. && npx expo export -p web
```

---

## ☁️ Vercel Deployment Guide

CarbonQuest is configured for deployment to Vercel:

1. **Import Repository**: Connect your GitHub repository to Vercel.
2. **Build Settings**:
   - **Framework Preset**: Other
   - **Build Command**: `npx expo export -p web`
   - **Output Directory**: `dist`
3. **Configure Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL`: Hosted PostgreSQL connection string (Neon, Supabase, or AWS RDS).
   - `JWT_SECRET`: Secure 64-character random string.
   - `JWT_EXPIRES_IN`: `7d`
   - `SEPOLIA_RPC_URL`: `https://ethereum-sepolia-rpc.publicnode.com`
   - `CARBONQUEST_CONTRACT_ADDRESS`: `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`
   - `BLOCKCHAIN_SIGNER_PRIVATE_KEY`: Dedicated backend transaction signer private key.
   - `EXPO_PUBLIC_API_URL`: `/api` (or custom API domain).
4. **Deploy**:
   - Vercel automatically deploys the static single-page app from `dist/` and runs backend API endpoints via `api/index.ts` serverless functions.
   - SPA client-side routing is handled through `vercel.json` rewrites.
