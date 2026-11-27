/**
 * CarbonQuest Database Seed Script
 * Populates initial user and sample baseline activities in PostgreSQL.
 */

import { PrismaClient, ActivityStatus, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding CarbonQuest PostgreSQL database...');

  const userPasswordHash = await bcrypt.hash('user123', 10);
  const verifierPasswordHash = await bcrypt.hash('verifier123', 10);
  const adminPasswordHash = await bcrypt.hash('admin123', 10);

  // 1. Create or upsert demo user
  const demoUser = await prisma.user.upsert({
    where: { email: 'alex.rivers@carbonquest.eco' },
    update: {
      name: 'Alex Rivers',
      role: Role.USER,
      passwordHash: userPasswordHash,
    },
    create: {
      id: 'user-demo-1',
      name: 'Alex Rivers',
      email: 'alex.rivers@carbonquest.eco',
      passwordHash: userPasswordHash,
      role: Role.USER,
      walletAddress: '0x71C5698b259E1882d921B7208E776F6b37775949',
    },
  });

  console.log(`✓ User created/upserted: ${demoUser.name} (${demoUser.id}) [Role: ${demoUser.role}]`);

  // 2. Create demo verifier user
  const verifier = await prisma.user.upsert({
    where: { email: 'auditor@carbonquest.eco' },
    update: {
      name: 'Green Registry Auditor',
      role: Role.VERIFIER,
      passwordHash: verifierPasswordHash,
    },
    create: {
      id: 'user-auditor-1',
      name: 'Green Registry Auditor',
      email: 'auditor@carbonquest.eco',
      passwordHash: verifierPasswordHash,
      role: Role.VERIFIER,
    },
  });

  console.log(`✓ Verifier created/upserted: ${verifier.name} (${verifier.id}) [Role: ${verifier.role}]`);

  // 2b. Create demo admin user
  const admin = await prisma.user.upsert({
    where: { email: 'admin@carbonquest.eco' },
    update: {
      name: 'Registry Administrator',
      role: Role.ADMIN,
      passwordHash: adminPasswordHash,
    },
    create: {
      id: 'user-admin-1',
      name: 'Registry Administrator',
      email: 'admin@carbonquest.eco',
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  console.log(`✓ Administrator created/upserted: ${admin.name} (${admin.id}) [Role: ${admin.role}]`);

  // 3. Initial sample activities
  const initialActivities = [
    {
      id: 'act-seed-1',
      userId: demoUser.id,
      title: 'Highland Reforestation Project',
      description: 'Planting of 12 native Douglas fir saplings with GPS-tagged coordinate verification.',
      category: 'tree_plantation',
      location: 'Pacific Northwest Valley',
      activityDate: new Date('2026-11-05T11:45:00Z'),
      status: ActivityStatus.APPROVED,
    },
    {
      id: 'act-seed-2',
      userId: demoUser.id,
      title: 'Rooftop Solar Array Generation',
      description: 'Verified 42 kWh renewable energy fed into community microgrid buffer.',
      category: 'renewable_energy',
      location: 'Smart Grid Node 4B',
      activityDate: new Date('2026-11-04T16:20:00Z'),
      status: ActivityStatus.APPROVED,
    },
    {
      id: 'act-seed-3',
      userId: demoUser.id,
      title: 'Urban Commute Carbon Avoidance',
      description: '24 km zero-emission bicycle transit replacing ICE vehicle commuter route.',
      category: 'public_transport',
      location: 'Metro Bikeway Loop',
      activityDate: new Date('2026-11-03T09:15:00Z'),
      status: ActivityStatus.APPROVED,
    },
    {
      id: 'act-seed-4',
      userId: demoUser.id,
      title: 'Coastal Plastic Interception',
      description: 'Volunteer cleanup tally logged and pending community auditor verification.',
      category: 'plastic_cleanup',
      location: 'Bay Estuary Sector C',
      activityDate: new Date('2026-11-01T14:30:00Z'),
      status: ActivityStatus.PENDING,
    },
    {
      id: 'act-seed-5',
      userId: demoUser.id,
      title: 'Closed-Loop Material Composting',
      description: 'Organic biological diversion from municipal landfill processing stream.',
      category: 'waste_recycling',
      location: 'Community Organics Facility',
      activityDate: new Date('2026-10-29T10:00:00Z'),
      status: ActivityStatus.APPROVED,
    },
  ];

  for (const act of initialActivities) {
    const createdActivity = await prisma.activity.upsert({
      where: { id: act.id },
      update: {},
      create: act,
    });

    if (act.status === ActivityStatus.APPROVED) {
      await prisma.verification.upsert({
        where: { id: `ver-${act.id}` },
        update: {},
        create: {
          id: `ver-${act.id}`,
          activityId: createdActivity.id,
          verifierId: verifier.id,
          decision: 'APPROVED',
          remarks: 'Verified by ecological baseline survey standard.',
        },
      });
    }
  }

  console.log(`✓ Seeded ${initialActivities.length} sample activities in PostgreSQL.`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
