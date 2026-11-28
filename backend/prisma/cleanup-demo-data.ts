/**
 * CarbonQuest Demo Data Cleanup Script
 *
 * Usage: cd backend && npx ts-node prisma/cleanup-demo-data.ts
 *
 * What this script does:
 * 1. Backs up all current users and activities to backups/pre-cleanup-TIMESTAMP.json
 * 2. Removes demo users (emails ending in @carbonquest.eco) EXCEPT ADMIN accounts
 * 3. Removes activities belonging to removed demo users
 * 4. Logs a summary
 *
 * IMPORTANT: Run this MANUALLY when you are ready to clean demo data.
 * This script is NOT run automatically.
 */

import { PrismaClient, Role } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('🧹 CarbonQuest Demo Data Cleanup');
  console.log('=====================================');

  // Step 1: Backup
  const backupsDir = path.resolve(__dirname, '../../backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupsDir, `pre-cleanup-${timestamp}.json`);

  const [allUsers, allActivities] = await Promise.all([
    prisma.user.findMany(),
    prisma.activity.findMany(),
  ]);

  fs.writeFileSync(backupPath, JSON.stringify({ users: allUsers, activities: allActivities }, null, 2));
  console.log(`✅ Backup saved to: ${backupPath}`);
  console.log(`   ${allUsers.length} users, ${allActivities.length} activities backed up`);

  // Step 2: Find demo users to remove (emails ending in @carbonquest.eco, excluding ADMIN)
  const demoUsersToRemove = allUsers.filter(
    (u) => u.email.endsWith('@carbonquest.eco') && u.role !== Role.ADMIN
  );

  const adminUsersPreserved = allUsers.filter(
    (u) => u.role === Role.ADMIN
  );

  console.log(`\n📋 Admin accounts preserved:`);
  adminUsersPreserved.forEach((u) => console.log(`   ✅ ${u.email} (${u.role})`));

  console.log(`\n🗑️  Demo users to remove (${demoUsersToRemove.length}):`);
  demoUsersToRemove.forEach((u) => console.log(`   ❌ ${u.email} (${u.role})`));

  if (demoUsersToRemove.length === 0) {
    console.log('\n✨ No demo users to remove. Database is already clean.');
    return;
  }

  // Step 3: Remove demo users (cascade deletes their activities)
  const demoUserIds = demoUsersToRemove.map((u) => u.id);

  const deletedActivities = await prisma.activity.deleteMany({
    where: { userId: { in: demoUserIds } },
  });

  const deletedUsers = await prisma.user.deleteMany({
    where: { id: { in: demoUserIds } },
  });

  console.log(`\n✅ Cleanup complete:`);
  console.log(`   ${deletedUsers.count} demo users removed`);
  console.log(`   ${deletedActivities.count} demo activities removed`);
  console.log(`   ${adminUsersPreserved.length} ADMIN account(s) preserved`);
  console.log('\n🎉 Database is now clean. Only real user accounts remain.');
}

main()
  .catch((err) => {
    console.error('❌ Cleanup script failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
