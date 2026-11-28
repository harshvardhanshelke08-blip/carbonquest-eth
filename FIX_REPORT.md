# CarbonQuest — Fix & Restoration Report

## 1. Problems Discovered

### Critical Bugs Fixed

| # | Problem | Root Cause |
|---|---------|-----------|
| 1 | Evidence images not displaying | No file upload endpoint existed; images stored as local `file://` URIs that were stripped before reaching the backend |
| 2 | Approve & Reject buttons missing | Buttons existed only inside a secondary detail modal, not on the activity cards directly |
| 3 | Anyone could become a verifier | Verifier portal had three public "Quick Switch" buttons that logged in as demo verifier accounts |
| 4 | App auto-logs in as demo user | `useAuth.tsx` auto-logged in as `alex.rivers@carbonquest.eco` on startup without any real session |
| 5 | Users could submit as other users | `createActivity` accepted `userId` from request body instead of from the authenticated token |
| 6 | No verifier request UI for users | Backend verifier request API existed but no frontend screen to access it |

---

## 2. Root Cause: Missing Images

**Cause 1 — No upload endpoint:**  
The backend had no `POST /api/upload/evidence` endpoint and no `multer` middleware. Images picked on mobile were stored as `file://` local URIs.

**Cause 2 — URI stripped before backend:**  
`sanitizeEvidenceForBackend()` in `services/api.ts` stripped all `file://` URIs to `null`. So `evidenceImageUrl` was `null` in the database for every activity.

**Cause 3 — Frontend condition hid images:**  
The image display conditions checked `!evidenceImageUrl.startsWith('file:')` — but since the value was `null`, nothing ever rendered.

**Fix applied:**  
- Backend now has `POST /api/upload/evidence` using `multer` (memory storage) + Cloudinary SDK  
- Frontend uploads the photo file first, gets a Cloudinary HTTPS URL back, stores that URL  
- Image display now checks `evidenceImageUrl.startsWith('https://')` and shows a placeholder when absent

---

## 3. Root Cause: Missing Approve/Reject Buttons

**Cause:**  
The activity cards in `verifier-portal.tsx` only showed an "Inspect & Decide" button that opened a full detail modal. The Approve/Reject buttons existed inside that modal but required two steps to reach.

**Fix applied:**  
Both **Approve** and **Reject** buttons are now directly on each activity card. The existing "View Details" button is preserved. All buttons call real backend endpoints (`approveActivityApi`, `rejectActivityApi`).

---

## 4. Root Cause: Role Security Issues

**Cause 1 — Public verifier switcher:**  
`verifier-portal.tsx` had a card with three buttons that called `loginAsVerifier(1|2|3)` to log in as hardcoded demo verifier accounts. Any public visitor could click these.

**Cause 2 — Auto demo login:**  
`useAuth.tsx` auto-logged in as `alex.rivers@carbonquest.eco` / `user123` on startup, so no real authentication was required.

**Cause 3 — Activity submission accepted any userId:**  
`createActivity` backend controller accepted `userId` from the request body, allowing activity submission on behalf of any user ID.

**Fixes applied:**  
- Removed the verifier switcher card entirely  
- Removed the auto-login fallback; app now redirects to `/login` when no session exists  
- `createActivity` now takes `userId` exclusively from the authenticated JWT token  
- `GET /api/activities/user/:userId` now enforces that users can only view their own activities

---

## 5. Files Modified

### Backend
- `backend/src/config/env.ts` — added Cloudinary env var fields
- `backend/src/index.ts` — mounted `/api/upload` router
- `backend/.env.example` — added Cloudinary placeholder vars
- `backend/.env` — added Cloudinary credentials (Cloudinary API Secret still needs to be filled)
- `backend/src/routes/activity.routes.ts` — changed POST to require authentication
- `backend/src/controllers/activity.controller.ts` — fixed userId source; added user auth guard; removed demo user creation
- `backend/package.json` — added `cleanup:demo` script
- `.gitignore` — added missing exclusion entries
- `README.md` — full rewrite with setup instructions

### Frontend
- `app/submit-activity.tsx` — added Cloudinary upload flow
- `app/verifier-portal.tsx` — added Approve/Reject buttons to cards; removed verifier switcher
- `app/(tabs)/impact.tsx` — fixed image display
- `app/(tabs)/index.tsx` — fixed image display
- `app/(tabs)/profile.tsx` — added "Request Verifier Access" button
- `app/_layout.tsx` — added auth guard redirect to login
- `hooks/useAuth.tsx` — removed auto demo login; initial user state is now null
- `hooks/useActivities.tsx` — changed to send Cloudinary URL, not base64
- `services/api.ts` — added `uploadEvidenceImageApi`, `createVerifierRequestApi`, `fetchMyVerifierRequestApi`; updated `sanitizeEvidenceForBackend`

---

## 6. Files Created

- `backend/src/services/cloudinary.service.ts` — Cloudinary upload service
- `backend/src/routes/upload.routes.ts` — image upload endpoint
- `backend/prisma/cleanup-demo-data.ts` — demo data cleanup script
- `backend/.gitignore` — prevents backend env from being committed
- `backend/.env.production.example` — production deployment template
- `app/request-verifier.tsx` — verifier access request screen
- `FIX_REPORT.md` — this document

---

## 7. Admin Account Preservation

The existing ADMIN account is preserved. The cleanup script explicitly protects all users with `role = 'ADMIN'` from deletion. The script must be run manually.

---

## 8. Blockchain Status

- **Contract**: `CarbonQuestRegistry`  
- **Address**: `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18`  
- **Network**: Ethereum Sepolia (Chain ID: 11155111)  
- **Status**: Preserved — not redeployed, not modified  
- **Etherscan**: https://sepolia.etherscan.io/address/0xA7Aea333BE136163871DD2c98a0fA15e767Eea18

---

## 9. Remaining Manual Steps

| Step | Action Required |
|------|----------------|
| **Required** | Add your Cloudinary API Secret to `backend/.env`: replace `PLACEHOLDER_REPLACE_WITH_REAL_SECRET` with the real value from your Cloudinary dashboard |
| **Optional** | Run `cd backend && npm run cleanup:demo` when ready to remove demo accounts from the database |
| **Optional** | Grant `VERIFIER_ROLE` to backend signer via `cd contracts && npx hardhat run scripts/authorize-backend-signer.ts --network sepolia` |

---

## 10. GitHub Readiness Checklist

- [x] `backend/.env` is in `.gitignore` — never committed
- [x] Root `.env` is in `.gitignore`
- [x] `node_modules/` is excluded
- [x] `backups/` is excluded
- [x] `*.pem` and `*.key` are excluded
- [x] No private keys in any source file
- [x] No hardcoded passwords in committed code
- [x] Contract address is public information — safe to commit
- [x] Cloudinary cloud name and API key are in `.env` — not committed
- [ ] **ACTION NEEDED**: Replace `PLACEHOLDER_REPLACE_WITH_REAL_SECRET` in `backend/.env` with real Cloudinary API Secret before running the app
