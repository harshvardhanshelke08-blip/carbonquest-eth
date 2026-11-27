/**
 * Development-Only Script: Create or Promote Verifier
 * Safe CLI command to provision a VERIFIER account without public API exposure.
 *
 * Usage:
 *   npx tsx prisma/create-verifier.ts <email> <password> <name>
 * Example:
 *   npx tsx prisma/create-verifier.ts verifier.clara@carbonquest.eco securepass123 "Clara Woods"
 */

import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const args = process.argv.slice(2);
  const email = args[0] || 'auditor2@carbonquest.eco';
  const rawPassword = args[1] || 'verifier123';
  const name = args[2] || 'Regional Verifier Specialist';

  console.log(`🔐 Provisioning development verifier: ${email}`);

  const passwordHash = await bcrypt.hash(rawPassword, 10);

  const verifier = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      role: Role.VERIFIER,
      passwordHash,
    },
    create: {
      email,
      name,
      role: Role.VERIFIER,
      passwordHash,
    },
  });

  console.log(`✅ Verifier account active:`);
  console.log(`   ID:    ${verifier.id}`);
  console.log(`   Name:  ${verifier.name}`);
  console.log(`   Email: ${verifier.email}`);
  console.log(`   Role:  ${verifier.role}`);
}

main()
  .catch((e) => {
    console.error('❌ Failed to provision verifier:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
