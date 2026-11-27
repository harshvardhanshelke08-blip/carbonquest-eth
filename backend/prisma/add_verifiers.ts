import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('verifier123', 10);

  const verifiers = [
    {
      id: 'user-verifier-1',
      name: 'Elena Rostova (Lead Field Auditor)',
      email: 'verifier1@carbonquest.eco',
      passwordHash,
      role: Role.VERIFIER,
      walletAddress: '0x1111111111111111111111111111111111111111',
    },
    {
      id: 'user-verifier-2',
      name: 'Marcus Vance (Satellite & GIS Auditor)',
      email: 'verifier2@carbonquest.eco',
      passwordHash,
      role: Role.VERIFIER,
      walletAddress: '0x2222222222222222222222222222222222222222',
    },
    {
      id: 'user-verifier-3',
      name: 'Dr. Priya Nair (Biomass Verification Specialist)',
      email: 'verifier3@carbonquest.eco',
      passwordHash,
      role: Role.VERIFIER,
      walletAddress: '0x3333333333333333333333333333333333333333',
    },
  ];

  for (const v of verifiers) {
    const upserted = await prisma.user.upsert({
      where: { email: v.email },
      update: {
        name: v.name,
        role: v.role,
        passwordHash: v.passwordHash,
      },
      create: v,
    });
    console.log(`✓ Verifier ready: ${upserted.name} (${upserted.email}) [ID: ${upserted.id}]`);
  }
}

main()
  .catch((e) => {
    console.error('Error adding verifiers:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
