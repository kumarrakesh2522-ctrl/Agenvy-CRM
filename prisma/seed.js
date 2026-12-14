const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { PrismaPg } = require('@prisma/adapter-pg');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
(async () => {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pw } = process.env;
  if (!email || !pw || pw.length < 10) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ chars)');
  const org = await db.organization.upsert({ where: { name: 'Agenvy' }, update: {}, create: { name: 'Agenvy' } });
  await db.user.upsert({ where: { email }, update: {}, create: { email, name: 'Super Admin', role: 'SUPER_ADMIN', orgId: org.id, passwordHash: await bcrypt.hash(pw, 12) } });
  await db.$disconnect();
})();
