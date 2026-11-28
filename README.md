# 🌿 CarbonQuest — Environmental Activity Registry

A blockchain-integrated platform for recording and verifying environmental activities on Ethereum Sepolia.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React Native / Expo (iOS, Android, Web) |
| Backend | Node.js / Express / TypeScript |
| Database | PostgreSQL via Prisma ORM |
| Blockchain | Solidity / Hardhat / Ethereum Sepolia |
| Smart Contract | CarbonQuestRegistry @ `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18` |
| Image Storage | Cloudinary (evidence photos) |

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- Expo CLI (`npm install -g expo-cli`)
- A Cloudinary free account ([cloudinary.com](https://cloudinary.com))

### 1. Clone and install

```bash
git clone <your-repo-url>
cd carbonquest

# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install
```

### 2. Configure environment variables

```bash
# Copy the example files
cp backend/.env.example backend/.env
```

Edit `backend/.env` with your values:

```env
PORT=5001
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/carbonquest_db"
JWT_SECRET="your-long-random-secret-string"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="*"

# Blockchain (Ethereum Sepolia)
SEPOLIA_RPC_URL="https://ethereum-sepolia-rpc.publicnode.com"
CARBONQUEST_CONTRACT_ADDRESS="0xA7Aea333BE136163871DD2c98a0fA15e767Eea18"
BLOCKCHAIN_SIGNER_PRIVATE_KEY="your_backend_signer_private_key"

# Cloudinary (get these from cloudinary.com/console)
CLOUDINARY_CLOUD_NAME=rhru7br3
CLOUDINARY_API_KEY=193922738678843
CLOUDINARY_API_SECRET=your_cloudinary_api_secret_here
```

### 3. Set up the database

```bash
cd backend
npx prisma migrate deploy
npx prisma generate
```

### 4. Run the application

**Backend:**
```bash
cd backend
npm run dev
# API available at http://localhost:5001/api
```

**Frontend:**
```bash
# From project root
npx expo start
```

## Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET` | ✅ | Random secret for JWT signing (min 32 chars) |
| `JWT_EXPIRES_IN` | ✅ | Token expiry (e.g. `7d`) |
| `PORT` | ✅ | Backend server port (default: 5001) |
| `CORS_ORIGIN` | ✅ | Allowed CORS origin (`*` for development) |
| `SEPOLIA_RPC_URL` | ✅ | Ethereum Sepolia RPC endpoint |
| `CARBONQUEST_CONTRACT_ADDRESS` | ✅ | Deployed contract address |
| `BLOCKCHAIN_SIGNER_PRIVATE_KEY` | ✅ | Private key of the backend signer wallet |
| `CLOUDINARY_CLOUD_NAME` | ✅ | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | ✅ | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | ✅ | Cloudinary API secret |

### Frontend (`EXPO_PUBLIC_API_URL`)

Set in `.env` or via EAS secrets:
```
EXPO_PUBLIC_API_URL=http://localhost:5001/api
```

## Cloudinary Setup

1. Sign up at [cloudinary.com](https://cloudinary.com) (free tier)
2. Go to Dashboard → Settings → API Keys
3. Copy your **Cloud Name**, **API Key**, and **API Secret**
4. Add them to `backend/.env`

## Smart Contract

- **Network**: Ethereum Sepolia (Chain ID: 11155111)
- **Address**: `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`
- **Etherscan**: [View on Sepolia Etherscan](https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18)

## User Roles

| Role | Permissions |
|------|-------------|
| **USER** | Register, login, submit activities, view own history |
| **VERIFIER** | Review and approve/reject activities |
| **ADMIN** | Full management: users, verifiers, audit logs |

## Security

- **Never commit `.env` files** — they are in `.gitignore`
- Private keys are only in `backend/.env` (never in frontend code)
- Roles are enforced server-side — the backend re-validates every request against the database
- Revoked verifier access takes effect immediately on the next API call

## Cleanup Demo Data

When ready to go live:
```bash
cd backend
npm run cleanup:demo
```
This backs up all data to `backups/` and removes demo accounts.

## GitHub Checklist

- [ ] `.env` files are NOT committed
- [ ] `node_modules/` folders are NOT committed
- [ ] `backups/` folder is NOT committed
- [ ] Private keys are NOT in any committed file
- [ ] Contract address `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18` is confirmed correct
