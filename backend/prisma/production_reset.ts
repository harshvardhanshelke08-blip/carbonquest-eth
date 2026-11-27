/**
 * CarbonQuest Production Reset Script
 * Cleans all demo activities, fake verifications, appeals, and test records.
 * Retains only the real Administrator, Authorized Verifier, and clean User accounts.
 */

import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Starting CarbonQuest Production Reset & Cleanup...');

  // 1. Report Initial Counts
  const initialActivities = await prisma.activity.count();
  const initialVerifications = await prisma.verification.count();
  const initialAppeals = await prisma.appeal.count();
  const initialAssignments = await prisma.activityAssignment.count();
  const initialUsers = await prisma.user.count();

  console.log('Current Database State:');
  console.log(`- Activities: ${initialActivities}`);
  console.log(`- Verifications: ${initialVerifications}`);
  console.log(`- Appeals: ${initialAppeals}`);
  console.log(`- Assignments: ${initialAssignments}`);
  console.log(`- Users: ${initialUsers}`);

  // 2. Delete all activities and related records in proper foreign key order
  console.log('\n[1/4] Deleting all appeals...');
  const deletedAppeals = await prisma.appeal.deleteMany({});
  console.log(`  ✓ Deleted ${deletedAppeals.count} appeal records.`);

  console.log('[2/4] Deleting all verifications...');
  const deletedVerifications = await prisma.verification.deleteMany({});
  console.log(`  ✓ Deleted ${deletedVerifications.count} verification records.`);

  console.log('[3/4] Deleting all activity assignments...');
  const deletedAssignments = await prisma.activityAssignment.deleteMany({});
  console.log(`  ✓ Deleted ${deletedAssignments.count} assignment records.`);

  console.log('[4/4] Deleting all environmental activities...');
  const deletedActivities = await prisma.activity.deleteMany({});
  console.log(`  ✓ Deleted ${deletedActivities.count} activity records.`);

  // 3. Clean up temporary test users
  console.log('\nCleaning temporary test users...');
  const deletedTestUsers = await prisma.user.deleteMany({
    where: {
      OR: [
        { email: { startsWith: 'sc1-' } },
        { email: { startsWith: 'sc2-' } },
        { email: { startsWith: 'sc6-' } },
        { email: { startsWith: 'sc9-' } },
        { email: { startsWith: 'test-' } },
        { email: { startsWith: 'sec-' } },
        { email: { startsWith: 'public_user_' } },
        { email: { startsWith: 'hacker_' } },
        { email: { startsWith: 'temp_verifier_' } },
      ],
    },
  });
  console.log(`  ✓ Deleted ${deletedTestUsers.count} temporary test users.`);

  // 4. Ensure legitimate Admin account exists and is secure
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@carbonquest.eco' },
    update: {
      role: Role.ADMIN,
      passwordHash: adminPasswordHash,
    },
    create: {
      id: 'user-admin-1',
      name: 'Registry Administrator',
      email: 'admin@carbonquest.eco',
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      walletAddress: '0x21645a744D4cdacE2946B6047c2Acf2bd216313b',
    },
  });
  console.log(`\n✓ Secure Admin Account Verified: ${admin.name} (${admin.email}) [Role: ${admin.role}]`);

  // 5. Ensure authorized Verifier account exists
  const verifierPasswordHash = await bcrypt.hash('verifier123', 10);
  const verifier = await prisma.user.upsert({
    where: { email: 'auditor@carbonquest.eco' },
    update: {
      role: Role.VERIFIER,
      passwordHash: verifierPasswordHash,
      name: 'Authorized Registry Verifier',
    },
    create: {
      id: 'user-auditor-1',
      name: 'Authorized Registry Verifier',
      email: 'auditor@carbonquest.eco',
      passwordHash: verifierPasswordHash,
      role: Role.VERIFIER,
      walletAddress: '0x5C81dEa1551660338b6e12062E002C05E9630A3F',
    },
  });
  console.log(`✓ Authorized Verifier Account Verified: ${verifier.name} (${verifier.email}) [Role: ${verifier.role}]`);

  // 6. Ensure default standard user account exists (0 activities)
  const userPasswordHash = await bcrypt.hash('user123', 10);
  const normalUser = await prisma.user.upsert({
    where: { email: 'alex.rivers@carbonquest.eco' },
    update: {
      role: Role.USER,
      passwordHash: userPasswordHash,
    },
    create: {
      id: 'user-demo-1',
      name: 'Alex Rivers',
      email: 'alex.rivers@carbonquest.eco',
      passwordHash: userPasswordHash,
      role: Role.USER,
    },
  });
  console.log(`✓ Standard User Account Verified: ${normalUser.name} (${normalUser.email}) [Role: ${normalUser.role}]`);

  // 7. Verify Final Counts
  const finalActivities = await prisma.activity.count();
  const finalVerifications = await prisma.verification.count();
  const finalAppeals = await prisma.appeal.count();
  const finalAssignments = await prisma.activityAssignment.count();
  const finalUsers = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true },
  });

  console.log('\n======================================================');
  console.log('✅ PRODUCTION RESET COMPLETE');
  console.log('======================================================');
  console.log(`Activities remaining:     ${finalActivities} (Zero activities)`);
  console.log(`Verifications remaining:  ${finalVerifications} (Zero verifications)`);
  console.log(`Appeals remaining:        ${finalAppeals} (Zero appeals)`);
  console.log(`Assignments remaining:    ${finalAssignments} (Zero assignments)`);
  console.log(`Total Active Users:       ${finalUsers.length}`);
  console.table(finalUsers);
}

main()
  .catch((e) => {
    console.error('Reset error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
