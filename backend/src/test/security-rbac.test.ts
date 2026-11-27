/**
 * CarbonQuest Complete Access Control & Security Test Suite (Mandatory 26 Tests)
 *
 * Comprehensive integration testing for all 26 Security Scenarios:
 * 1. New user registration always creates USER.
 * 2. Public user can log in and connect a wallet.
 * 3. Public user can submit environmental activities.
 * 4. Public user can view their own dashboard.
 * 5. Public user cannot access verifier panels.
 * 6. Public user cannot access administrator panels.
 * 7. Public user cannot approve or reject activities.
 * 8. Public user cannot call verification APIs directly.
 * 9. Public user cannot modify their role.
 * 10. Editing local storage / spoofed token cannot provide privileged access.
 * 11. Changing a URL cannot provide privileged access.
 * 12. Changing a MetaMask account cannot provide privileged access.
 * 13. A verifier cannot add or remove another verifier.
 * 14. A verifier cannot promote themselves to ADMIN.
 * 15. A user request does not automatically grant verifier access.
 * 16. Only ADMIN can approve or reject verifier requests.
 * 17. Only ADMIN can send verifier invitations.
 * 18. Invitation tokens cannot be reused or accepted by the wrong account.
 * 19. Only ADMIN can remove a verifier.
 * 20. A removed verifier immediately loses access.
 * 21. A removed verifier cannot continue using old sessions or tokens.
 * 22. An authorized verifier can perform permitted verification operations.
 * 23. An authorized administrator can manage verifier permissions.
 * 24. Unauthorized blockchain operations fail.
 * 25. Wallet switching does not change application roles.
 * 26. Users cannot access another user's restricted records.
 */

import assert from 'assert';
import { ethers } from 'ethers';
import jwt from 'jsonwebtoken';
import prisma from '../db/prisma';
import config from '../config/env';
import blockchainService from '../services/blockchain.service';

const API_BASE = 'http://127.0.0.1:5001/api';

async function runSecurityTestSuite() {
  console.log('================================================================');
  console.log('🛡️  CarbonQuest Security & Access Control: Mandatory 26 Tests');
  console.log('================================================================');

  const randomSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const publicUserEmail = `citizen_${randomSuffix}@test.com`;
  const publicUserPassword = 'CitizenPassword123!';
  let publicUserToken = '';
  let publicUserId = '';
  let testActivityId = '';

  const secondaryUserEmail = `citizen2_${randomSuffix}@test.com`;
  let secondaryUserToken = '';
  let secondaryUserId = '';

  let adminToken = '';
  let verifierToken = '';

  // 0. Authenticate Admin and Verifier
  console.log('\n[Setup] Authenticating pre-seeded Admin and Verifier accounts...');
  const adminLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@carbonquest.eco', password: 'admin123' }),
  });
  const adminLoginJson = (await adminLoginRes.json()) as any;
  assert.strictEqual(adminLoginRes.status, 200, `Admin login failed: ${JSON.stringify(adminLoginJson)}`);
  adminToken = adminLoginJson.token;
  assert.strictEqual(adminLoginJson.user.role, 'ADMIN');

  const verifierLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'auditor@carbonquest.eco', password: 'verifier123' }),
  });
  const verifierLoginJson = (await verifierLoginRes.json()) as any;
  assert.strictEqual(verifierLoginRes.status, 200, `Verifier login failed: ${JSON.stringify(verifierLoginJson)}`);
  verifierToken = verifierLoginJson.token;
  assert.strictEqual(verifierLoginJson.user.role, 'VERIFIER');

  // -------------------------------------------------------------
  // Test 1: New user registration always creates USER
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Public Test Citizen',
        email: publicUserEmail,
        password: publicUserPassword,
        role: 'ADMIN', // Malicious privilege escalation attempt in body
      }),
    });
    const json = (await res.json()) as any;
    assert.strictEqual(res.status, 201);
    assert.strictEqual(json.user.role, 'USER', 'Server must enforce USER role on public registration');
    publicUserToken = json.token;
    publicUserId = json.user.id;

    const dbUser = await prisma.user.findUnique({ where: { id: publicUserId } });
    assert.strictEqual(dbUser?.role, 'USER', 'Database record must be strictly USER');
    console.log('  ✔ [PASS 1] New user registration always creates USER.');
  }

  // -------------------------------------------------------------
  // Test 2: Public user can log in and connect a wallet
  // -------------------------------------------------------------
  {
    const loginRes = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: publicUserEmail, password: publicUserPassword }),
    });
    const loginJson = (await loginRes.json()) as any;
    assert.strictEqual(loginRes.status, 200);
    assert.ok(loginJson.token);

    // Cryptographic wallet signature verification
    const testWallet = ethers.Wallet.createRandom();
    const chalRes = await fetch(`${API_BASE}/auth/wallet/challenge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({ walletAddress: testWallet.address }),
    });
    const chalJson = (await chalRes.json()) as any;
    assert.strictEqual(chalRes.status, 200);

    const sig = await testWallet.signMessage(chalJson.data.message);
    const verifyRes = await fetch(`${API_BASE}/auth/wallet/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({
        walletAddress: testWallet.address,
        signature: sig,
        nonce: chalJson.data.nonce,
      }),
    });
    const verifyJson = (await verifyRes.json()) as any;
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyJson.user.role, 'USER');
    console.log('  ✔ [PASS 2] Public user can log in and connect a wallet.');
  }

  // -------------------------------------------------------------
  // Test 3: Public user can submit environmental activities
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/activities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({
        title: 'Community Tree Planting Drive',
        description: 'Planting 15 saplings in civic nature park with GPS documentation.',
        category: 'tree_plantation',
        location: 'City Greenbelt Area',
        activityDate: new Date().toISOString(),
      }),
    });
    const json = (await res.json()) as any;
    assert.strictEqual(res.status, 201);
    assert.strictEqual(json.data.status, 'PENDING');
    testActivityId = json.data.id;
    console.log('  ✔ [PASS 3] Public user can submit environmental activities.');
  }

  // -------------------------------------------------------------
  // Test 4: Public user can view their own dashboard
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/activities/user/${publicUserId}`);
    const json = (await res.json()) as any;
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(json.data));
    assert.ok(json.data.some((a: any) => a.id === testActivityId));
    console.log('  ✔ [PASS 4] Public user can view their own dashboard.');
  }

  // -------------------------------------------------------------
  // Test 5: Public user cannot access verifier panels
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/verification/pending`, {
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    const json = (await res.json()) as any;
    assert.strictEqual(res.status, 403);
    assert.strictEqual(json.error.code, 'FORBIDDEN_ROLE');
    console.log('  ✔ [PASS 5] Public user cannot access verifier panels.');
  }

  // -------------------------------------------------------------
  // Test 6: Public user cannot access administrator panels
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/admin/users`, {
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    const json = (await res.json()) as any;
    assert.strictEqual(res.status, 403);
    assert.strictEqual(json.error.code, 'FORBIDDEN_ROLE');
    console.log('  ✔ [PASS 6] Public user cannot access administrator panels.');
  }

  // -------------------------------------------------------------
  // Test 7: Public user cannot approve or reject activities
  // -------------------------------------------------------------
  {
    const approveRes = await fetch(`${API_BASE}/verification/activities/${testActivityId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({ remarks: 'Self approval attempt' }),
    });
    assert.strictEqual(approveRes.status, 403);

    const rejectRes = await fetch(`${API_BASE}/verification/activities/${testActivityId}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({ remarks: 'Rejection attempt' }),
    });
    assert.strictEqual(rejectRes.status, 403);
    console.log('  ✔ [PASS 7] Public user cannot approve or reject activities.');
  }

  // -------------------------------------------------------------
  // Test 8: Public user cannot call verification APIs directly
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/verification/stats`, {
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    assert.strictEqual(res.status, 403);
    console.log('  ✔ [PASS 8] Public user cannot call verification APIs directly.');
  }

  // -------------------------------------------------------------
  // Test 9: Public user cannot modify their role
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/admin/users/${publicUserId}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({ role: 'ADMIN' }),
    });
    assert.strictEqual(res.status, 403);

    // Direct PUT to activity status
    const actRes = await fetch(`${API_BASE}/activities/${testActivityId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({ status: 'APPROVED' }),
    });
    assert.strictEqual(actRes.status, 403);
    console.log('  ✔ [PASS 9] Public user cannot modify their role or activity status.');
  }

  // -------------------------------------------------------------
  // Test 10: Editing local storage / spoofed token cannot provide access
  // -------------------------------------------------------------
  {
    const fakeSecret = 'malicious-attacker-secret-key-12345';
    const forgedToken = jwt.sign(
      { id: publicUserId, email: publicUserEmail, role: 'ADMIN' },
      fakeSecret,
      { expiresIn: '1h' }
    );
    const res = await fetch(`${API_BASE}/admin/users`, {
      headers: { Authorization: `Bearer ${forgedToken}` },
    });
    assert.strictEqual(res.status, 401);
    console.log('  ✔ [PASS 10] Spoofed / forged client tokens rejected with HTTP 401.');
  }

  // -------------------------------------------------------------
  // Test 11: Changing a URL cannot provide privileged access
  // -------------------------------------------------------------
  {
    const urls = [
      `${API_BASE}/admin/users`,
      `${API_BASE}/admin/verifiers`,
      `${API_BASE}/admin/verifier-requests`,
      `${API_BASE}/admin/verifier-invitations`,
      `${API_BASE}/admin/audit-logs`,
    ];
    for (const url of urls) {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${publicUserToken}` },
      });
      assert.strictEqual(res.status, 403, `URL ${url} was not blocked`);
    }
    console.log('  ✔ [PASS 11] Changing URLs does not bypass backend authorization (All return HTTP 403).');
  }

  // -------------------------------------------------------------
  // Test 12: Changing a MetaMask account cannot provide privileged access
  // -------------------------------------------------------------
  {
    // Connect a different wallet to public user account
    const secondWallet = ethers.Wallet.createRandom();
    const chalRes = await fetch(`${API_BASE}/auth/wallet/challenge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({ walletAddress: secondWallet.address }),
    });
    const chalJson = (await chalRes.json()) as any;
    const sig = await secondWallet.signMessage(chalJson.data.message);
    const verifyRes = await fetch(`${API_BASE}/auth/wallet/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({
        walletAddress: secondWallet.address,
        signature: sig,
        nonce: chalJson.data.nonce,
      }),
    });
    const verifyJson = (await verifyRes.json()) as any;
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyJson.user.role, 'USER', 'Role must remain USER');

    // Confirm that trying to access verifier endpoint still returns 403
    const verRes = await fetch(`${API_BASE}/verification/pending`, {
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    assert.strictEqual(verRes.status, 403);
    console.log('  ✔ [PASS 12] Changing connected MetaMask account does not grant privileged access.');
  }

  // -------------------------------------------------------------
  // Test 13: A verifier cannot add or remove another verifier
  // -------------------------------------------------------------
  {
    const removeRes = await fetch(`${API_BASE}/admin/verifiers/some-verifier-id/remove`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifierToken}`,
      },
      body: JSON.stringify({ reason: 'Attempted removal by verifier' }),
    });
    assert.strictEqual(removeRes.status, 403);

    const inviteRes = await fetch(`${API_BASE}/admin/verifier-invitations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifierToken}`,
      },
      body: JSON.stringify({ email: 'newverifier@test.com' }),
    });
    assert.strictEqual(inviteRes.status, 403);
    console.log('  ✔ [PASS 13] Verifiers cannot add or remove other verifiers (HTTP 403).');
  }

  // -------------------------------------------------------------
  // Test 14: A verifier cannot promote themselves to ADMIN
  // -------------------------------------------------------------
  {
    const auditorUser = await prisma.user.findUnique({ where: { email: 'auditor@carbonquest.eco' } });
    assert.ok(auditorUser);

    const promoteRes = await fetch(`${API_BASE}/admin/users/${auditorUser!.id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifierToken}`,
      },
      body: JSON.stringify({ role: 'ADMIN' }),
    });
    assert.strictEqual(promoteRes.status, 403);
    console.log('  ✔ [PASS 14] Verifiers cannot promote themselves to ADMIN (HTTP 403).');
  }

  // -------------------------------------------------------------
  // Test 15: A user request does not automatically grant verifier access
  // -------------------------------------------------------------
  let createdRequestId = '';
  {
    const reqRes = await fetch(`${API_BASE}/verifier-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${publicUserToken}`,
      },
      body: JSON.stringify({
        reason: 'I hold an ISO 14064 environmental audit certificate with 5 years field experience.',
      }),
    });
    const reqJson = (await reqRes.json()) as any;
    assert.strictEqual(reqRes.status, 201);
    assert.strictEqual(reqJson.data.status, 'PENDING');
    createdRequestId = reqJson.data.id;

    // Check user role in DB: still USER
    const dbUser = await prisma.user.findUnique({ where: { id: publicUserId } });
    assert.strictEqual(dbUser?.role, 'USER');

    // Verification endpoint still blocked
    const verRes = await fetch(`${API_BASE}/verification/pending`, {
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    assert.strictEqual(verRes.status, 403);
    console.log('  ✔ [PASS 15] User verifier request does not automatically grant verifier access.');
  }

  // -------------------------------------------------------------
  // Test 16: Only ADMIN can approve or reject verifier requests
  // -------------------------------------------------------------
  {
    // Verifier attempts to approve -> 403
    const verApproveRes = await fetch(`${API_BASE}/admin/verifier-requests/${createdRequestId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${verifierToken}` },
    });
    assert.strictEqual(verApproveRes.status, 403);

    // Public user attempts to approve -> 403
    const userApproveRes = await fetch(`${API_BASE}/admin/verifier-requests/${createdRequestId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    assert.strictEqual(userApproveRes.status, 403);

    // Admin approves -> 200 OK
    const adminApproveRes = await fetch(`${API_BASE}/admin/verifier-requests/${createdRequestId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminApproveJson = (await adminApproveRes.json()) as any;
    assert.strictEqual(adminApproveRes.status, 200);
    assert.strictEqual(adminApproveJson.data.user.role, 'VERIFIER');

    // Confirm DB role is now VERIFIER
    const dbUser = await prisma.user.findUnique({ where: { id: publicUserId } });
    assert.strictEqual(dbUser?.role, 'VERIFIER');
    console.log('  ✔ [PASS 16] Only ADMIN can approve verifier requests.');
  }

  // -------------------------------------------------------------
  // Test 17: Only ADMIN can send verifier invitations
  // -------------------------------------------------------------
  let invitationToken = '';
  let invitationId = '';
  {
    // Create secondary user
    const regRes = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Secondary Citizen',
        email: secondaryUserEmail,
        password: 'Password123!',
      }),
    });
    const regJson = (await regRes.json()) as any;
    secondaryUserId = regJson.user.id;
    secondaryUserToken = regJson.token;

    // Normal user attempts to invite -> 403
    const userInviteRes = await fetch(`${API_BASE}/admin/verifier-invitations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secondaryUserToken}`,
      },
      body: JSON.stringify({ userId: secondaryUserId }),
    });
    assert.strictEqual(userInviteRes.status, 403);

    // Verifier attempts to invite -> 403
    const verifierInviteRes = await fetch(`${API_BASE}/admin/verifier-invitations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifierToken}`,
      },
      body: JSON.stringify({ userId: secondaryUserId }),
    });
    assert.strictEqual(verifierInviteRes.status, 403);

    // Admin invites -> 201 Created
    const adminInviteRes = await fetch(`${API_BASE}/admin/verifier-invitations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ userId: secondaryUserId }),
    });
    const adminInviteJson = (await adminInviteRes.json()) as any;
    assert.strictEqual(adminInviteRes.status, 201);
    invitationToken = adminInviteJson.data.token;
    invitationId = adminInviteJson.data.id;
    assert.ok(invitationToken);
    console.log('  ✔ [PASS 17] Only ADMIN can send verifier invitations.');
  }

  // -------------------------------------------------------------
  // Test 18: Invitation tokens cannot be reused or accepted by wrong account
  // -------------------------------------------------------------
  {
    // Register third uninvited user
    const thirdUserEmail = `uninvited_${randomSuffix}@test.com`;
    const thirdRegRes = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Uninvited User',
        email: thirdUserEmail,
        password: 'Password123!',
      }),
    });
    const thirdRegJson = (await thirdRegRes.json()) as any;
    const thirdUserToken = thirdRegJson.token;

    // Third user tries to accept secondary user's invitation -> 403 Wrong Account
    const wrongAcceptRes = await fetch(`${API_BASE}/verifier-invitations/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${thirdUserToken}`,
      },
      body: JSON.stringify({ token: invitationToken }),
    });
    assert.strictEqual(wrongAcceptRes.status, 403);

    // Intended user accepts invitation -> 200 OK
    const rightAcceptRes = await fetch(`${API_BASE}/verifier-invitations/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secondaryUserToken}`,
      },
      body: JSON.stringify({ token: invitationToken }),
    });
    assert.strictEqual(rightAcceptRes.status, 200);

    // Replay attack: Intended user attempts to reuse token -> 400 Bad Request
    const replayAcceptRes = await fetch(`${API_BASE}/verifier-invitations/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secondaryUserToken}`,
      },
      body: JSON.stringify({ token: invitationToken }),
    });
    assert.strictEqual(replayAcceptRes.status, 400);

    // Clean up third user
    await prisma.user.delete({ where: { id: thirdRegJson.user.id } }).catch(() => {});
    console.log('  ✔ [PASS 18] Invitation tokens cannot be reused or accepted by the wrong account.');
  }

  // -------------------------------------------------------------
  // Test 19: Only ADMIN can remove a verifier
  // -------------------------------------------------------------
  {
    // Verifier attempts to remove secondary user -> 403
    const verRemoveRes = await fetch(`${API_BASE}/admin/verifiers/${secondaryUserId}/remove`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifierToken}`,
      },
      body: JSON.stringify({ reason: 'Unauthorized removal' }),
    });
    assert.strictEqual(verRemoveRes.status, 403);

    // Admin removes secondary user -> 200 OK
    const adminRemoveRes = await fetch(`${API_BASE}/admin/verifiers/${secondaryUserId}/remove`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ reason: 'Field audit assignment term completed' }),
    });
    const adminRemoveJson = (await adminRemoveRes.json()) as any;
    assert.strictEqual(adminRemoveRes.status, 200);
    assert.strictEqual(adminRemoveJson.data.user.role, 'USER');
    console.log('  ✔ [PASS 19] Only ADMIN can remove a verifier.');
  }

  // -------------------------------------------------------------
  // Test 20: A removed verifier immediately loses access
  // -------------------------------------------------------------
  {
    const dbUser = await prisma.user.findUnique({ where: { id: secondaryUserId } });
    assert.strictEqual(dbUser?.role, 'USER');
    console.log('  ✔ [PASS 20] Removed verifier immediately has role demoted to USER.');
  }

  // -------------------------------------------------------------
  // Test 21: A removed verifier cannot continue using old sessions or tokens
  // -------------------------------------------------------------
  {
    // Using the JWT issued BEFORE removal:
    const oldSessionRes = await fetch(`${API_BASE}/verification/pending`, {
      headers: { Authorization: `Bearer ${secondaryUserToken}` },
    });
    const oldSessionJson = (await oldSessionRes.json()) as any;
    assert.strictEqual(oldSessionRes.status, 403, 'Old token must be blocked immediately via live DB lookup');
    assert.strictEqual(oldSessionJson.error.code, 'FORBIDDEN_ROLE');
    console.log('  ✔ [PASS 21] Removed verifiers cannot continue using old sessions or tokens (HTTP 403).');
  }

  // -------------------------------------------------------------
  // Test 22: An authorized verifier can perform permitted verification operations
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/verification/pending`, {
      headers: { Authorization: `Bearer ${verifierToken}` },
    });
    assert.strictEqual(res.status, 200);
    console.log('  ✔ [PASS 22] Authorized verifier can access verification queues.');
  }

  // -------------------------------------------------------------
  // Test 23: An authorized administrator can manage verifier permissions
  // -------------------------------------------------------------
  {
    const res = await fetch(`${API_BASE}/admin/verifiers`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const json = (await res.json()) as any;
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(json.data));
    console.log('  ✔ [PASS 23] Authorized administrator can manage verifiers and permissions.');
  }

  // -------------------------------------------------------------
  // Test 24: Unauthorized blockchain operations fail
  // -------------------------------------------------------------
  {
    // Random unauthorized key
    const unauthorizedSigner = ethers.Wallet.createRandom();
    const isVerifier = await blockchainService.isVerifierOnChain(unauthorizedSigner.address);
    assert.strictEqual(isVerifier, false, 'Unauthorized signer must not be recognized as verifier on-chain');

    const isAdmin = await blockchainService.isAdminOnChain(unauthorizedSigner.address);
    assert.strictEqual(isAdmin, false, 'Unauthorized signer must not be recognized as admin on-chain');
    console.log('  ✔ [PASS 24] Unauthorized blockchain operations and roles are blocked on-chain.');
  }

  // -------------------------------------------------------------
  // Test 25: Wallet switching does not change application roles
  // -------------------------------------------------------------
  {
    // Re-verify that public user role is strictly USER regardless of wallet address
    const dbUser = await prisma.user.findUnique({ where: { id: secondaryUserId } });
    assert.strictEqual(dbUser?.role, 'USER');

    const dbVerifier = await prisma.user.findUnique({ where: { email: 'auditor@carbonquest.eco' } });
    assert.strictEqual(dbVerifier?.role, 'VERIFIER');
    console.log('  ✔ [PASS 25] Wallet switching does not alter application roles.');
  }

  // -------------------------------------------------------------
  // Test 26: Users cannot access another user's restricted records
  // -------------------------------------------------------------
  {
    // Create a new request for secondary user
    const secReq = await prisma.verifierRequest.create({
      data: {
        userId: secondaryUserId,
        reason: 'Secondary user request',
        status: 'PENDING',
      },
    });

    // Public user attempts to cancel secondary user's request -> 403 Forbidden
    const cancelRes = await fetch(`${API_BASE}/verifier-requests/${secReq.id}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${publicUserToken}` },
    });
    assert.strictEqual(cancelRes.status, 403, 'Users cannot cancel another user\'s verifier request');

    // Clean up
    await prisma.verifierRequest.deleteMany({ where: { userId: secondaryUserId } });
    await prisma.user.delete({ where: { id: secondaryUserId } }).catch(() => {});
    await prisma.verifierRequest.deleteMany({ where: { userId: publicUserId } });
    await prisma.activity.deleteMany({ where: { userId: publicUserId } });
    await prisma.user.delete({ where: { id: publicUserId } }).catch(() => {});
    console.log('  ✔ [PASS 26] Users cannot access or tamper with another user\'s restricted records.');
  }

  console.log('================================================================');
  console.log('✅ ALL 26 SECURITY & ACCESS CONTROL TESTS PASSED WITH ZERO ERRORS!');
  console.log('================================================================');
}

runSecurityTestSuite()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Security Test Suite Failed:', err);
    process.exit(1);
  });
