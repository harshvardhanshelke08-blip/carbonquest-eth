# CarbonQuest Backend & Database Service

Node.js, Express, TypeScript, and PostgreSQL backend service for the CarbonQuest environmental impact tracking platform.

## Architecture & Technology Stack

- **Runtime**: Node.js (v18+)
- **Language**: TypeScript 5.8
- **Framework**: Express.js 4.21
- **Database**: PostgreSQL 16 (running via Docker or native)
- **ORM**: Prisma ORM 5.22
- **Validation**: Zod 3.24
- **CORS & Environment**: CORS, dotenv

## Directory Structure

```
backend/
├── prisma/
│   ├── schema.prisma       # Prisma models: User, Activity, Verification
│   └── seed.ts             # Initial seed script with demo user & baseline data
├── src/
│   ├── config/
│   │   └── env.ts          # Validated environment configuration
│   ├── controllers/
│   │   └── activity.controller.ts # Handlers with security & validation rules
│   ├── db/
│   │   └── prisma.ts       # Singleton PrismaClient instance
│   ├── middleware/
│   │   └── errorHandler.ts # Global error handler and Zod validation formatter
│   ├── routes/
│   │   ├── activity.routes.ts # Activity API endpoints
│   │   └── health.routes.ts   # System and database health check
│   └── index.ts            # Express server initialization
├── .env                    # Active environment variables
├── .env.example            # Template for environment configuration
├── package.json
└── tsconfig.json
```

## Database Models

### 1. `User`
- `id` (String / UUID, Primary Key)
- `name` (String)
- `email` (String, Unique)
- `walletAddress` (String, Optional)
- `createdAt` (DateTime)
- Relations: `activities`, `verifications`

### 2. `Activity`
- `id` (String / UUID, Primary Key)
- `userId` (String, Foreign Key -> User)
- `title` (String)
- `description` (String)
- `category` (Enum: `tree_plantation`, `waste_recycling`, `plastic_cleanup`, `renewable_energy`, `water_conservation`, `public_transport`, `other`)
- `location` (String)
- `activityDate` (DateTime)
- `evidenceImageUrl` (String, Optional)
- `status` (Enum: `PENDING`, `APPROVED`, `REJECTED`, defaults to `PENDING`)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)
- Relations: `user`, `verifications`
- Indexes: `[userId]`, `[category]`, `[status]`, `[createdAt]`

### 3. `Verification`
- `id` (String / UUID, Primary Key)
- `activityId` (String, Foreign Key -> Activity)
- `verifierId` (String, Foreign Key -> User)
- `decision` (Enum: `APPROVED`, `REJECTED`)
- `remarks` (String, Optional)
- `verifiedAt` (DateTime)
- Relations: `activity`, `verifier`
- Indexes: `[activityId]`, `[verifierId]`

## REST API Specification

| Method | Endpoint | Description | Constraints |
|---|---|---|---|
| `GET` | `/api/health` | Service & DB Health Check | Returns DB connectivity state |
| `GET` | `/api/activities` | List activities | Query params: `category`, `status`, `userId` |
| `POST` | `/api/activities` | Submit green activity | Forced to `PENDING`. Self-approval blocked |
| `GET` | `/api/activities/:id` | Get single activity | Includes user and verification records |
| `GET` | `/api/activities/user/:userId` | Get user activities | Ordered by `createdAt DESC` |
| `PUT` | `/api/activities/:id` | Update activity fields | Can update `title`, `description`, `location`, `evidenceImageUrl`, `activityDate`. Modifying `status` triggers **HTTP 403 Forbidden** |

## Setup & Running

### 1. Start PostgreSQL
```bash
docker run -d --name carbonquest-postgres -p 5432:5432 -e POSTGRES_USER=carbonquest -e POSTGRES_PASSWORD=carbonquest -e POSTGRES_DB=carbonquest_db postgres:16-alpine
```

### 2. Configure Environment
```bash
cp .env.example .env
# Default PORT=5001, DATABASE_URL="postgresql://carbonquest:carbonquest@localhost:5432/carbonquest_db?schema=public"
```

### 3. Synchronize Schema and Seed
```bash
npm run db:push
npm run db:seed
```

### 4. Run Development / Production Server
```bash
# Build TypeScript
npm run build

# Start Production Server
npm start

# Or Run Live Dev Server with tsx
npm run dev
```
