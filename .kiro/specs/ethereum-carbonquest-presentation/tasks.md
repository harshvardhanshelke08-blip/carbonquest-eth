# Implementation Plan: CarbonQuest — Fix & Restore

## Overview

Fix the existing CarbonQuest project. Do NOT create a new project or redesign the application. All tasks operate on the existing codebase at `/Users/apple/Downloads/eth project`. Each task references the specific files to modify.

## Tasks

- [x] 1. Add Cloudinary image upload endpoint to backend
  - Install `cloudinary` and `multer` npm packages in `backend/`
  - Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` to `backend/src/config/env.ts` validation
  - Add these three variables to `backend/.env.example` (with placeholder values, never real secrets)
  - Create `backend/src/services/cloudinary.service.ts` that configures the Cloudinary SDK using env vars and exports `uploadEvidenceImage(fileBuffer: Buffer, mimeType: string): Promise<string>` which uploads to the `carbonquest/evidence` folder and returns the secure HTTPS URL
  - Create `backend/src/routes/upload.routes.ts` with `POST /api/upload/evidence` using `multer` (memory storage, 10MB limit, images only) and `authenticateToken` middleware; call `uploadEvidenceImage` and return `{ success: true, url: string }`
  - Mount this route in `backend/src/index.ts` before the 404 handler: `app.use('/api/upload', uploadRouter)`
  - Files to modify: `backend/src/config/env.ts`, `backend/src/index.ts`, `backend/.env.example`
  - Files to create: `backend/src/services/cloudinary.service.ts`, `backend/src/routes/upload.routes.ts`

- [x] 2. Fix image upload in the frontend submit-activity screen
  - In `app/submit-activity.tsx`, when the user picks a photo, upload the file to `POST /api/upload/evidence` using `multipart/form-data` fetch (not base64 JSON)
  - After successful upload, store the returned Cloudinary HTTPS URL as `evidenceImageUrl`
  - Pass `evidenceImageUrl` (the Cloudinary URL) to `addActivity()` and to `createActivityOnApi()`; do NOT pass `evidenceBase64` to the backend
  - Show an upload progress indicator while uploading to Cloudinary
  - If upload fails, show an error message and do not proceed with activity submission
  - In `services/api.ts`, update `sanitizeEvidenceForBackend()` — Cloudinary HTTPS URLs starting with `https://res.cloudinary.com` must NOT be stripped; only strip `file://`, `content://`, `ph://` prefixes
  - Files to modify: `app/submit-activity.tsx`, `services/api.ts`

- [x] 3. Fix image display in activity detail views
  - In `app/verifier-portal.tsx`, in the `selectedActivity` detail modal: render `<Image source={{ uri: selectedActivity.evidenceImageUrl }} />` whenever `evidenceImageUrl` is a non-empty string starting with `https://`; remove the condition that hides the image when it starts with `file:`
  - Add a `Pressable` wrapper around the evidence image that opens the full Cloudinary URL via `Linking.openURL()`
  - Show a placeholder card with an Ionicons `image-off-outline` icon and the text "No evidence image" when `evidenceImageUrl` is null or empty
  - In `app/(tabs)/impact.tsx`, apply the same fix to any activity detail modal or card that renders evidence images
  - In `app/(tabs)/index.tsx` (Home tab), if activity cards show a photo thumbnail, apply the same fix
  - Files to modify: `app/verifier-portal.tsx`, `app/(tabs)/impact.tsx`, `app/(tabs)/index.tsx`

- [x] 4. Restore Approve and Reject buttons in the verifier portal
  - In `app/verifier-portal.tsx`, add two side-by-side buttons directly in each activity card's `actionsRow` (the section shown when `!isOwnActivity && !hasAlreadyVoted`):
    - "Reject" button: outline style, red border/text, sets `selectedActivity` to item and `rejectModalVisible` to `true`
    - "Approve" button: primary style (green), sets `selectedActivity` to item and `approveModalVisible` to `true`
  - Rename the existing "Inspect & Decide" button to "View Details" — it opens the full detail modal; inside that modal keep the existing Approve/Reject buttons too
  - Both approve and reject flows must call the real backend: `approveActivityApi(activity.id, remarks, token)` and `rejectActivityApi(activity.id, reason, token)`
  - Files to modify: `app/verifier-portal.tsx`

- [x] 5. Remove public demo verifier account switcher from verifier portal
  - In `app/verifier-portal.tsx`, remove the entire "Quick Verifier Account Switcher" card — the `<Card>` block containing the three verifier login buttons (`verifier1@carbonquest.eco`, `verifier2@carbonquest.eco`, `verifier3@carbonquest.eco`) and the `loginAsVerifier` calls
  - Remove the import of `loginAsVerifier` from `useAuth` in this file if it is no longer used
  - Files to modify: `app/verifier-portal.tsx`

- [x] 6. Fix authentication startup — stop auto-logging in as demo user
  - In `hooks/useAuth.tsx`, the `AuthProvider` initial state hardcodes the demo user object — change that initial `useState` to `null`
  - In the `loadSession` `useEffect`, remove the `else` branch that calls `loginApi('alex.rivers@carbonquest.eco', 'user123')` when no saved session exists; when no session exists, simply leave `user` and `token` as `null`
  - In `app/_layout.tsx`, add a redirect to `/login` when `user` is `null` and `isLoadingAuth` is `false`
  - Files to modify: `hooks/useAuth.tsx`, `app/_layout.tsx`

- [x] 7. Add verifier request screen for authenticated users
  - Create `app/request-verifier.tsx` — a screen for authenticated USERs to submit a verifier access request
  - Form fields: `reason` (multiline text, min 10 characters), optional `walletAddress` (pre-filled from `user.walletAddress` if connected)
  - On submit, call `POST /api/verifier-requests` using a new `createVerifierRequestApi(payload, token)` function in `services/api.ts`
  - In `services/api.ts`, also add `fetchMyVerifierRequestApi(token)` that calls `GET /api/verifier-requests/my`
  - At the top of the screen, show the user's existing request status (PENDING/APPROVED/REJECTED) with a badge; if PENDING, disable the form and show "Your request is under review"
  - After successful submission, show: "Your verifier access request has been submitted. The admin will review your application."
  - In `app/(tabs)/profile.tsx`, add a "Request Verifier Access" button navigating to this screen — only visible when `user.role === 'USER'`
  - Files to create: `app/request-verifier.tsx`
  - Files to modify: `services/api.ts`, `app/(tabs)/profile.tsx`

- [x] 8. Secure role enforcement — verify backend APIs are properly protected
  - In `backend/src/routes/activity.routes.ts`, change `POST /api/activities` from `optionalAuthenticateToken` to `authenticateToken` so only logged-in users can submit activities
  - In `backend/src/controllers/activity.controller.ts`'s `getActivitiesByUser`, add a check: if `req.user` exists and `req.user.id !== userId` and `req.user.role !== 'ADMIN'`, return 403 `FORBIDDEN`
  - Remove the fallback that creates a demo user when the target `userId` is not found (the block starting `if (!user) { user = await prisma.user.create({ data: { id: targetUserId, name: req.user?.name || 'Alex Rivers' ...`) — this silently creates demo accounts and must be removed; return 404 instead
  - Files to modify: `backend/src/routes/activity.routes.ts`, `backend/src/controllers/activity.controller.ts`

- [x] 9. Database backup and demo data cleanup script
  - Create `backend/prisma/cleanup-demo-data.ts`:
    1. Backs up all current users and activities to `backups/pre-cleanup-TIMESTAMP.json`
    2. Deletes users whose email ends in `@carbonquest.eco` EXCEPT those with `role = 'ADMIN'`
    3. Deletes activities whose `userId` matches the deleted users
    4. Logs a summary: users removed, activities removed, ADMIN accounts preserved
  - Add `"cleanup:demo": "ts-node prisma/cleanup-demo-data.ts"` to `backend/package.json` scripts
  - Do NOT run this script automatically
  - Files to create: `backend/prisma/cleanup-demo-data.ts`
  - Files to modify: `backend/package.json`

- [x] 10. Add Cloudinary env vars to backend .env and update .gitignore
  - Add to `backend/.env`:
    ```
    CLOUDINARY_CLOUD_NAME=rhru7br3
    CLOUDINARY_API_KEY=193922738678843
    CLOUDINARY_API_SECRET=PLACEHOLDER_REPLACE_WITH_REAL_SECRET
    ```
  - Add these three keys to `backend/.env.example` with placeholder values and a comment: `# Cloudinary image storage (required for evidence uploads)`
  - Verify `backend/.env` is in root `.gitignore`; add it if not
  - Create `backend/.gitignore` if it does not exist, with `.env` on the first line
  - Files to modify: `backend/.env`, `backend/.env.example`, root `.gitignore`

- [x] 11. Deployment preparation and GitHub readiness
  - Update root `.gitignore` to exclude: `backend/.env`, `.env`, `backend/node_modules`, `node_modules`, `backend/dist`, `dist`, `.expo`, `*.pem`, `*.key`, `backups/*.json`, `backups/`
  - Update `README.md` with:
    - Setup section: clone, install deps, configure env, run backend, run frontend
    - Environment variables section listing every required backend env var
    - Cloudinary setup section explaining where to find the API secret
    - Note: never commit `.env` files
  - Create `backend/.env.production.example` listing all env vars needed for production
  - Files to modify: `.gitignore`, `README.md`
  - Files to create: `backend/.env.production.example`

- [x] 12. Final verification and delivery report
  - Create `FIX_REPORT.md` documenting:
    1. Problems discovered and root causes
    2. Root cause of missing images
    3. Root cause of missing Approve/Reject buttons
    4. Root cause of role security issues
    5. Files modified and created
    6. Admin account preservation confirmation
    7. Blockchain contract preservation (0xA7Aea333BE136163871DD2c98a0fA15e767Eea18 on Sepolia, not redeployed)
    8. Remaining manual steps for the admin
    9. GitHub readiness checklist
  - Files to create: `FIX_REPORT.md`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "10"] },
    { "id": 1, "tasks": ["2", "5", "6", "8"] },
    { "id": 2, "tasks": ["3", "4", "7"] },
    { "id": 3, "tasks": ["9", "11"] },
    { "id": 4, "tasks": ["12"] }
  ]
}
```

## Notes

- Do NOT create a new project. Work only on files in the existing `/Users/apple/Downloads/eth project/` codebase.
- Do NOT redeploy the smart contract. The deployed contract `0xA7Aea333BE136163871DD2c98a0fA15e767Eea18` on Sepolia is preserved.
- Task 10 adds Cloudinary env vars to `backend/.env`. The user must replace `PLACEHOLDER_REPLACE_WITH_REAL_SECRET` with the real Cloudinary API Secret manually.
- Task 9 (cleanup script) is created but NOT executed automatically — the admin runs it when ready.
- Cloudinary cloud name: `rhru7br3`, API key: `193922738678843`.
- Backend TypeScript: use `import cloudinary from 'cloudinary'` (v2 SDK).
- All images must be served from Cloudinary HTTPS URLs (`https://res.cloudinary.com/rhru7br3/...`).
